import mongoose, { Schema, Types } from 'mongoose';
import type { Document } from 'mongoose';
import type { IList } from './List.js';
import type { IBoard } from './Board.js';
import type { IUser } from './User.js';

export interface ICard extends Document {
  title: string;
  description?: string;
  listId: Types.ObjectId | IList;
  boardId: Types.ObjectId | IBoard;
  labels: string[];
  comments?: Array<{
    _id?: Types.ObjectId;
    author?: Types.ObjectId | IUser;
    text: string;
    createdAt?: Date;
  }>;
  dueDate?: Date;
  members: Types.ObjectId[] | IUser[];
  position: number;
  createdBy?: Types.ObjectId | IUser;
  completed: boolean;
  _destroy: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const cardSchema = new Schema<ICard>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    listId: { type: Schema.Types.ObjectId, ref: 'List', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    labels: [{ type: String }],
    comments: [{
      author: { type: Schema.Types.ObjectId, ref: 'User' },
      text: { type: String, trim: true },
      createdAt: { type: Date, default: Date.now }
    }],
    dueDate: { type: Date },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    position: { type: Number, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    completed: { type: Boolean, default: false },
    _destroy: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Indexes
// Fast lookup of cards in a board/list and ordering by position
cardSchema.index({ boardId: 1 });
cardSchema.index({ listId: 1, position: 1 });
cardSchema.index({ members: 1 });

export const Card = mongoose.model<ICard>('Card', cardSchema);
