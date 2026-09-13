export interface SubmissionData {
  _id?: string;
  inquiryId: string;
  husbandName?: string;
  wifeName?: string;
  surname?: string;
  coupleName?: string;
  couplePhoto?: string;
  photoThumbnailUrl?: string;
  status: string;
  programId?: string;
  programName?: string;
  programDate?: string;
  programTime?: string;
  venue?: string;
  cardTemplate?: string;
  cardTemplateUrl?: string;
  invitationCardUrl?: string;
  heartX?: number;
  heartY?: number;
  heartWidth?: number;
  heartHeight?: number;
  photoZoom?: number;
  photoOffsetY?: number;
  program?: {
    name?: string;
    date?: string;
    time?: string;
    venue?: string;
    cardTemplate?: string;
    cardTemplateUrl?: string;
    heartX?: number;
    heartY?: number;
    heartWidth?: number;
    heartHeight?: number;
  };
}
