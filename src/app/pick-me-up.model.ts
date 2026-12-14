export type PickMeUpType = 'photo' | 'quote' | 'story' | 'video';

export interface PickMeUp {
  id: string;
  type: PickMeUpType;
  title: string;
  content: string;
  image?: string;
  imageAlt?: string;
}
