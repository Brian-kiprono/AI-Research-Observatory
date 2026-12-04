export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  theme: 'dark' | 'light';
  researchInterests: string[];
  followedInstitutions: string[];
  emailAlertsEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type BookmarkItemType = 'paper' | 'model' | 'dataset' | 'discovery';

export interface ResearchBookmarkRecord {
  id: string;
  userId: string;
  itemId: string;
  itemType: BookmarkItemType;
  title: string;
  subtitle: string;
  sourceProvider: string;
  sourceUrl: string;
  tags: string[];
  notes: string;
  collectionId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResearchCollectionRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResearchProjectRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: 'active' | 'review' | 'archived';
  researchQuestions: string[];
  attachedPaperIds: string[];
  attachedModelIds: string[];
  attachedDatasetIds: string[];
  findings: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectAttachmentRecord {
  id: string;
  userId: string;
  projectId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storagePath: string;
  createdAt?: string;
}
