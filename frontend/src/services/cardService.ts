import api from '@/lib/axios';
import type { CardItem } from '@/types/board';

export const cardService = {
  create: async (listId: string, title: string, position?: number, description?: string) => {
    // route is mounted under /api/boards via backend routing, so path becomes /api/boards/lists/:listId/cards
    const res = await api.post(`/boards/lists/${listId}/cards`, { title, position, description }, { withCredentials: true });
    return { card: res.data.card as CardItem, message: res.data.message };
  },

  update: async (id: string, payload: { title?: string; description?: string; position?: number; listId?: string; completed?: boolean; members?: string[]; labels?: string[] }) => {
    const res = await api.put(`/boards/cards/${id}`, payload, { withCredentials: true });
    return { card: res.data.card as CardItem, message: res.data.message };
  },

  remove: async (id: string) => {
    const res = await api.delete(`/boards/cards/${id}`, { withCredentials: true });
    return { success: res.status === 200, message: res.data.message };
  },
  postComment: async (cardId: string, text: string) => {
    const res = await api.post(`/boards/cards/${cardId}/comments`, { text }, { withCredentials: true });
    return { card: res.data.card as CardItem, message: res.data.message };
  },
  deleteComment: async (cardId: string, commentId: string) => {
    const res = await api.delete(`/boards/cards/${cardId}/comments/${commentId}`, { withCredentials: true });
    return { card: res.data.card as CardItem, message: res.data.message };
  },
};

export default cardService;
