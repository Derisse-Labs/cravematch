import { ensureSession, getSupabase } from "@/lib/supabase";
import { isRole } from "@/lib/room-utils";
import type { RoomJoinResponse, RoomState } from "@/lib/types";

type RoomRow = {
  id: string;
  code: string;
  place_prompt: string;
  preferences_ready: boolean;
  matched_food_id: string | null;
};

type MemberRow = {
  user_id: string;
  role: string;
};

type LikeRow = {
  user_id: string;
  food_id: string;
};

type PostgrestErrorLike = {
  message: string;
  code?: string;
};

function toError(error: PostgrestErrorLike, fallback: string) {
  return new Error(error.message || fallback);
}

async function getOwnRole(roomId: string, userId: string) {
  const { data, error } = await getSupabase()
    .from("room_members")
    .select("role")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle<Pick<MemberRow, "role">>();

  if (error) {
    throw toError(error, "Unable to join room.");
  }

  if (!data || !isRole(data.role)) {
    throw new Error("You're not in this room anymore. Create or join a room.");
  }

  return data.role;
}

export async function createRoomRequest(): Promise<RoomJoinResponse> {
  await ensureSession();
  const { data, error } = await getSupabase().rpc("create_room").single<RoomRow>();

  if (error || !data) {
    throw toError(error ?? { message: "" }, "Unable to create room.");
  }

  return { roomId: data.id, roomCode: data.code, role: "A" };
}

export async function joinRoomRequest(roomCode: string): Promise<RoomJoinResponse> {
  const userId = await ensureSession();
  const { data, error } = await getSupabase().rpc("join_room", { p_code: roomCode }).single<RoomRow>();

  if (error || !data) {
    throw toError(error ?? { message: "" }, "Unable to join room.");
  }

  // Rejoining is a no-op server-side, so read back the role this user actually holds.
  const role = await getOwnRole(data.id, userId);

  return { roomId: data.id, roomCode: data.code, role };
}

// Returns null when the room no longer exists (or this user is no longer in it).
export async function getRoomStateRequest(roomId: string): Promise<RoomState | null> {
  await ensureSession();
  const supabase = getSupabase();

  const [roomResult, membersResult, likesResult] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, code, place_prompt, preferences_ready, matched_food_id")
      .eq("id", roomId)
      .maybeSingle<RoomRow>(),
    supabase.from("room_members").select("user_id, role").eq("room_id", roomId),
    supabase
      .from("likes")
      .select("user_id, food_id")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true }),
  ]);

  const error = roomResult.error ?? membersResult.error ?? likesResult.error;

  if (error) {
    throw toError(error, "Unable to load room.");
  }

  const room = roomResult.data;

  if (!room) {
    return null;
  }

  const members = (membersResult.data ?? []) as MemberRow[];
  const likes = (likesResult.data ?? []) as LikeRow[];
  const roleByUser = new Map(members.map((member) => [member.user_id, member.role]));
  const playerA: string[] = [];
  const playerB: string[] = [];

  for (const like of likes) {
    const role = roleByUser.get(like.user_id);

    if (role === "A") {
      playerA.push(like.food_id);
    } else if (role === "B") {
      playerB.push(like.food_id);
    }
  }

  return {
    roomId: room.id,
    roomCode: room.code,
    playerA,
    playerB,
    match: room.matched_food_id,
    placePrompt: room.place_prompt,
    preferencesReady: room.preferences_ready,
    hasGuest: members.some((member) => member.role === "B"),
  };
}

export async function likeFoodRequest(roomId: string, foodId: string) {
  await ensureSession();
  const { error } = await getSupabase().from("likes").insert({ room_id: roomId, food_id: foodId });

  // 23505: already liked, which is fine. 42501/23503: no longer a member of this room.
  if (error && error.code !== "23505") {
    if (error.code === "42501" || error.code === "23503") {
      throw new Error("Room not found.");
    }

    throw toError(error, "Unable to save like.");
  }

  // The match is set by a database trigger, so read the room back.
  return getRoomStateRequest(roomId);
}

export async function saveRoomPreferencesRequest(roomId: string, prompt: string) {
  await ensureSession();
  const { error } = await getSupabase()
    .from("rooms")
    .update({ place_prompt: prompt.trim(), preferences_ready: true })
    .eq("id", roomId)
    .select("id")
    .single();

  if (error) {
    throw toError(error, "Unable to save place preferences.");
  }

  const room = await getRoomStateRequest(roomId);

  if (!room) {
    throw new Error("Room not found.");
  }

  return room;
}

export async function leaveRoomRequest(roomId: string) {
  await ensureSession();
  const { error } = await getSupabase().rpc("leave_room", { p_room_id: roomId });

  if (error) {
    throw toError(error, "Unable to leave room.");
  }
}

// A fresh name per subscription: a refresh resubscribes before the old channel is fully removed.
let channelCount = 0;

// Calls onChange whenever the room, its members or its likes change.
export function subscribeToRoom(roomId: string, onChange: () => void) {
  const supabase = getSupabase();
  const channel = supabase
    .channel(`cravematch-room-${roomId}-${++channelCount}`)
    .on("postgres_changes", { event: "*", schema: "cravematch", table: "rooms", filter: `id=eq.${roomId}` }, onChange)
    // Delete events can't be filtered server-side; they carry only the primary key.
    .on("postgres_changes", { event: "DELETE", schema: "cravematch", table: "rooms" }, (payload) => {
      if ((payload.old as { id?: string }).id === roomId) {
        onChange();
      }
    })
    .on(
      "postgres_changes",
      { event: "*", schema: "cravematch", table: "room_members", filter: `room_id=eq.${roomId}` },
      onChange,
    )
    .on("postgres_changes", { event: "*", schema: "cravematch", table: "likes", filter: `room_id=eq.${roomId}` }, onChange)
    // Events right after subscribing can be missed, so refetch once the channel is live.
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        onChange();
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
