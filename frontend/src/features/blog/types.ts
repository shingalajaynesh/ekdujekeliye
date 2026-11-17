export interface BlogAuthor {
  name: string;
  role: string;
  avatar: string;
  bio: string;
}

export interface BlogFaq {
  question: string;
  answer: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  category: 'Finance & Wealth' | 'Relationship Harmony' | 'Wedding & Traditions' | 'NRI & Global';
  publishedAt: string;
  updatedAt: string;
  readingTimeMinutes: number;
  coverImage: string;
  author: BlogAuthor;
  tags: string[];
  content: {
    leadParagraph: string;
    sections: {
      heading: string;
      bodyParagraphs: string[];
      callout?: {
        title: string;
        text: string;
      };
      keyTakeaways?: string[];
    }[];
  };
  faqs: BlogFaq[];
  relatedSlugs: string[];
}

export interface BlogCategory {
  id: string;
  name: string;
  description: string;
  slug: string;
}
