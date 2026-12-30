export interface Person {
  id: number;
  name: string;
  birthDate: string | null;
  deathDate: string | null;
  birthPlace: string | null;
  bio: string | null;
  parentId: number | null;
  parent2Id: number | null;
  photoUrl: string | null;
  createdAt?: string;
}

export interface AudioItem {
  id: number;
  personId: number;
  url: string;
  title: string | null;
  createdAt: string;
}

export interface DocumentItem {
  id: number;
  personId: number;
  url: string;
  title: string | null;
  year: string | null;
  createdAt: string;
}
