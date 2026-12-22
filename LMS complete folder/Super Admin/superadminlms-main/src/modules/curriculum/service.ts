import { api, seg } from '@/services/apiClient';
import type { Board, Chapter, Subject } from '@/types';

export const listBoards = () => api.get<Board[]>('/curriculum/boards');
export const listChapters = (versionId: string, classNo: number, subjectId: string) =>
  api.get<Chapter[]>('/curriculum/chapters', { version: versionId, class: classNo, subject: subjectId });
export const addBoard = (input: { name: string; version: string }) =>
  api.post<Board>('/curriculum/boards', input);
export const addSubject = (boardId: string, input: { name: string; classes: number[] }) =>
  api.post<Subject>(`/curriculum/boards/${seg(boardId)}/subjects`, input);
export const addChapter = (
  input: Pick<Chapter, 'boardId' | 'versionId' | 'classNo' | 'subjectId' | 'title'>,
) => api.post<Chapter>('/curriculum/chapters', input);
