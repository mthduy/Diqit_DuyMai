import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { ICard } from '../models/Card.js';
import type { IUser } from '../models/User.js';
import { Card } from '../models/Card.js';
import { List } from '../models/List.js';

type CreateCardBody = {
  title?: string;
  description?: string;
  position?: number;
  boardId?: string | mongoose.Types.ObjectId;
};

type UpdateCardBody = {
  title?: string;
  description?: string;
  position?: number;
  listId?: string | mongoose.Types.ObjectId;
  completed?: boolean;
  members?: Array<string | mongoose.Types.ObjectId | { _id?: string }>;
  labels?: string[];
};

// POST /lists/:listId/cards
export const createCard = async (req: Request<{ listId: string }, any, CreateCardBody>, res: Response) => {
  try {
    const { listId } = req.params;
    const { title, description, position } = req.body;
  const userId = req.user?._id;

    if (!mongoose.isValidObjectId(listId)) 
      return res.status(400).json({ message: 'Invalid list id' });
    if (!title || typeof title !== 'string' || title.trim().length < 1) 
      return res.status(400).json({ message: 'Title is required' });

    const list = await List.findById(listId);
    if (!list) return res.status(404).json({ message: 'List not found' });

    const boardId = (list.boardId) || req.body.boardId;
    if (!boardId || !mongoose.isValidObjectId(String(boardId))) 
      return res.status(400).json({ message: 'Invalid board id' });

    const pos = typeof position === 'number' ? position : await Card.countDocuments({ listId });

  const createdBy = userId && mongoose.isValidObjectId(String(userId)) ? new mongoose.Types.ObjectId(String(userId)) : undefined;

  const doc = await Card.create({ title: title.trim(), description: description || '', listId, boardId, position: pos, createdBy });
    const populated = await Card.findById(doc._id).populate('createdBy', 'displayName username avatarUrl');
    return res.status(201).json({ card: populated || doc, message: 'Tạo thẻ thành công' });
  } catch (err) {
    console.error('createCard error', err);
    return res.status(500).json({ message: 'Tạo thẻ thất bại' });
  }
};

// PUT /cards/:id
export const updateCard = async (req: Request<{ id: string }, any, UpdateCardBody>, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, position, listId, completed, members, labels } = req.body;
    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid card id' });

    type UpdateCardPayload = Partial<{
      title: string;
      description: string;
      position: number;
      listId: mongoose.Types.ObjectId | string;
      completed: boolean;
      members: (mongoose.Types.ObjectId | string)[];
      labels: string[];
    }>;

    const update: UpdateCardPayload = {};
    if (typeof title === 'string') 
      update.title = title.trim();
    if (typeof description === 'string') 
      update.description = description;
    if (typeof position === 'number') 
      update.position = position;
    if (listId && mongoose.isValidObjectId(String(listId))) 
      update.listId = new mongoose.Types.ObjectId(String(listId));
    if (typeof completed === 'boolean') 
      update.completed = completed;
    if (Array.isArray(members)) {
      // Validate and convert member IDs
      const validMembers = members
        .map((m) => (typeof m === 'string' ? m : (m && typeof m === 'object' && '_id' in m ? String((m as { _id?: string })._id) : String(m))))
        .map((s) => s.trim())
        .filter((s) => mongoose.isValidObjectId(s))
        .map((s) => new mongoose.Types.ObjectId(s));
      update.members = validMembers;
    }
    if (Array.isArray(labels)) {
      // Labels are strings, just validate they're strings
      update.labels = labels.filter((l) => typeof l === 'string' && l.trim().length > 0);
    }

    const updated = await Card.findByIdAndUpdate(id, { $set: update }, { new: true })
      .populate('createdBy', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl');
    if (!updated) 
      return res.status(404).json({ message: 'Card not found' });
    return res.status(200).json({ card: updated, message: 'Cập nhật thẻ thành công' });
  } catch (err) {
    console.error('updateCard error', err);
    return res.status(500).json({ message: 'Cập nhật thẻ thất bại' });
  }
};

// DELETE /cards/:id
export const deleteCard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id' });

    const card = await Card.findById(id);
    if (!card) return res.status(404).json({ message: 'Card not found' });

    await Card.findByIdAndDelete(id);
    return res.status(200).json({ message: 'Xóa thẻ thành công' });
  } catch (err) {
    console.error('deleteCard error', err);
    return res.status(500).json({ message: 'Xóa thẻ thất bại' });
  }
};

// POST /cards/:id/comments
export const addComment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
  const { text } = req.body;
  const userId = req.user?._id;

    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid card id' });
    if (!text || typeof text !== 'string' || !text.trim()) return res.status(400).json({ message: 'Comment text is required' });

  if (!userId) 
    return res.status(401).json({ message: 'Unauthorized' });

  const author = mongoose.isValidObjectId(String(userId)) ? new mongoose.Types.ObjectId(String(userId)) : undefined;
  const comment = { author, text: text.trim(), createdAt: new Date() };

    const updated = await Card.findByIdAndUpdate(
      id,
      { $push: { comments: comment } },
      { new: true }
    )
      .populate('createdBy', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl')
      .populate('comments.author', 'displayName username avatarUrl');

    if (!updated) 
      return res.status(404).json({ message: 'Card not found' });
    return res.status(201).json({ card: updated, message: 'Đã thêm bình luận' });
  } catch (err) {
    console.error('addComment error', err);
    return res.status(500).json({ message: 'Thêm bình luận thất bại' });
  }
};

// DELETE /cards/:cardId/comments/:commentId
export const deleteComment = async (req: Request, res: Response) => {
  try {
    const { cardId, commentId } = req.params;
  const userId = req.user?._id?.toString();

    if (!mongoose.isValidObjectId(cardId) || !mongoose.isValidObjectId(commentId))
      return res.status(400).json({ message: 'Invalid id' });

    const card = await Card.findById(cardId).populate('comments.author', 'displayName username avatarUrl');
    if (!card) 
      return res.status(404).json({ message: 'Card not found' });

    const comments = card.comments || [];
    const comment = comments.find((c) => String(c._id) === String(commentId));
    if (!comment) 
      return res.status(404).json({ message: 'Comment not found' });

    const authorId = comment.author && typeof comment.author === 'object' && ('_id' in comment.author)
      ? String(comment.author._id)
      : String(comment.author);
    // Allow deletion by comment author or card creator
    const cardCreatorId = card.createdBy ? String(card.createdBy._id || card.createdBy) : null;
    if (authorId !== userId && cardCreatorId !== userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const updated = await Card.findByIdAndUpdate(cardId, { $pull: { comments: { _id: commentId } } }, { new: true })
      .populate('createdBy', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl')
      .populate('comments.author', 'displayName username avatarUrl');

    return res.status(200).json({ card: updated, message: 'Đã xóa bình luận' });
  } catch (err) {
    console.error('deleteComment error', err);
    return res.status(500).json({ message: 'Xóa bình luận thất bại' });
  }
};

export default { createCard, updateCard, deleteCard, addComment, deleteComment };
