import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { List } from '../models/List.js';
import { Board } from '../models/Board.js';
import type { IUser } from '../models/User.js';

// GET /boards/:boardId/lists
export const getListsByBoard = async (req: Request, res: Response) => {
  try {
    const { boardId } = req.params;
    if (!mongoose.isValidObjectId(boardId))
        return res.status(400).json({ message: 'Invalid board id' });

    const lists = await List.find({ boardId }).sort({ position: 1 });
    return res.status(200).json({ lists });
  } catch (err) {
    console.error('getListsByBoard error', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

// POST /boards/:boardId/lists
export const createList = async (req: Request, res: Response) => {
  try {
    const { boardId } = req.params;
    const { title, position } = req.body;
    const ownerId = req.user?._id;

    if (!mongoose.isValidObjectId(boardId)) 
      return res.status(400).json({ message: 'Invalid board id' });
    if (!title || typeof title !== 'string' || title.trim().length < 1) 
      return res.status(400).json({ message: 'Title is required' });

    // Optional: check board exists and user has access
    const board = await Board.findById(boardId);
    if (!board) 
      return res.status(404).json({ message: 'Board not found' });

    // Position default: append to end
    let pos = typeof position === 'number' ? position : await List.countDocuments({ boardId });

    const doc = await List.create({ title: title.trim(), boardId, position: pos });
    return res.status(201).json({ list: doc, message: 'Tạo danh sách thành công' });
  } catch (err) {
    console.error('createList error', err);
    return res.status(500).json({ message: 'Tạo danh sách thất bại' });
  }
};

// PUT /lists/:id
export const updateList = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, position } = req.body;
    if (!mongoose.isValidObjectId(id))
       return res.status(400).json({ message: 'Invalid id' });

    type UpdateListPayload = Partial<{
      title: string;
      position: number;
    }>;

    const update: UpdateListPayload = {};
    if (typeof title === 'string') update.title = title.trim();
    if (typeof position === 'number') update.position = position;

    const updated = await List.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!updated) 
      return res.status(404).json({ message: 'List not found' });
    return res.status(200).json({ list: updated, message: 'Cập nhật danh sách thành công' });
  } catch (err) {
    console.error('updateList error', err);
    return res.status(500).json({ message: 'Cập nhật danh sách thất bại' });
  }
};

// DELETE /lists/:id
export const deleteList = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid id' });

    const list = await List.findById(id);
    if (!list) 
      return res.status(404).json({ message: 'List not found' });

    await List.findByIdAndDelete(id);
    return res.status(200).json({ message: 'Xóa danh sách thành công' });
  } catch (err) {
    console.error('deleteList error', err);
    return res.status(500).json({ message: 'Xóa danh sách thất bại' });
  }
};

export default {
  getListsByBoard,
  createList,
  updateList,
  deleteList,
};
