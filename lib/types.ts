export type Person = { id: string; name: string; photo_url: string | null };

export type EventStatus = 'draft' | 'active' | 'completed';

export type PublicEvent = {
  id: string;
  name: string;
  group_photo_url: string | null;
  status: EventStatus;
};

export type PublicParticipant = Person & {
  draw_completed: boolean;
  has_code: boolean;
};

export type EventPayload = {
  event: PublicEvent | null;
  participants: PublicParticipant[];
  completed: number;
  total: number;
};
