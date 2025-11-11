import api from '@/lib/axios';
import type { ListItem } from '@/types/board';

export const listService = {
  listByBoard: async (boardId: string): Promise<ListItem[]> => {
    const res = await api.get(`/boards/${boardId}`, { withCredentials: true });
    // backend `GET /boards/:id` returns { board, lists, cards }
    return (res.data.lists || []) as ListItem[];
  },

  create: async (boardId: string, title: string, position?: number) => {
    const res = await api.post(`/boards/${boardId}/lists`, { title, position }, { withCredentials: true });
    return { list: res.data.list as ListItem, message: res.data.message };
  },

  update: async (id: string, payload: { title?: string; position?: number }) => {
    const res = await api.put(`/boards/lists/${id}`, payload, { withCredentials: true });
    return { list: res.data.list as ListItem, message: res.data.message };
  },

  remove: async (id: string) => {
    const res = await api.delete(`/boards/lists/${id}`, { withCredentials: true });
    return { success: res.status === 200, message: res.data.message };
  },
};

export default listService;
