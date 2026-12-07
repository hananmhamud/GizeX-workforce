import { api } from './api';

export interface LoadedAttachment {
  blobUrl: string;
  mimeType: string;
  filename: string;
}

export async function fetchAttachmentBlob(
  leaveRequestId: number,
  fileIndex: number,
  fallbackFilename: string
): Promise<LoadedAttachment> {
  const response = await api.get<Blob>(
    `/leave-requests/${leaveRequestId}/attachments/${fileIndex}`,
    { responseType: 'blob' }
  );
  const mimeType = response.data.type || 'application/octet-stream';
  const blobUrl = URL.createObjectURL(response.data);
  return {
    blobUrl,
    mimeType,
    filename: fallbackFilename || `attachment-${leaveRequestId}-${fileIndex}`,
  };
}
