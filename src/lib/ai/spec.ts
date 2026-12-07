import { z } from "zod";

export const ROOM_TYPES = [
  "living",
  "kitchen",
  "bedroom",
  "bathroom",
  "dining",
  "study",
  "hall",
  "utility",
  "open",
] as const;

const roomSchema = z.object({
  id: z.string().min(1),
  type: z.enum(ROOM_TYPES),
  area: z.number().min(2).max(400),
  adjacent: z.array(z.string()).optional(),
  attached_bath: z.boolean().optional(),
});

const openingSchema = z.object({
  room: z.string().min(1),
  wall: z.enum(["north", "south", "east", "west"]),
  kind: z.enum(["door", "window"]),
  width: z.number().min(0.6).max(6).optional(),
});

export const sceneSpecSchema = z
  .object({
    building: z.object({
      floors: z.number().int().min(1).max(3),
      style: z.string(),
      unit: z.enum(["m", "ft"]),
    }),
    rooms: z.array(roomSchema).min(1).max(20),
    openings: z.array(openingSchema).optional(),
    materials: z
      .object({ exterior_wall: z.string().optional(), floor: z.string().optional() })
      .optional(),
    assumptions: z.array(z.string()).optional(),
  })
  .superRefine((spec, ctx) => {
    const ids = new Set(spec.rooms.map((r) => r.id));
    if (ids.size !== spec.rooms.length) {
      ctx.addIssue({ code: "custom", message: "room ids must be unique" });
    }
    for (const room of spec.rooms) {
      for (const ref of room.adjacent ?? []) {
        if (!ids.has(ref)) {
          ctx.addIssue({ code: "custom", message: `adjacent id "${ref}" is not a room id` });
        }
      }
    }
    for (const opening of spec.openings ?? []) {
      if (!ids.has(opening.room)) {
        ctx.addIssue({ code: "custom", message: `opening room "${opening.room}" is not a room id` });
      }
    }
  });

export type SceneSpec = z.infer<typeof sceneSpecSchema>;
export type RoomSpec = SceneSpec["rooms"][number];
