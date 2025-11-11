import type { Request, Response } from 'express';
import mongoose, { type FilterQuery } from 'mongoose';
import type { IBoard } from '../models/Board.js';
import { Board } from '../models/Board.js';
import { List } from '../models/List.js';
import { Card } from '../models/Card.js';

const DEBUG = (process.env.NODE_ENV || 'development') !== 'production';

function parseMembersInput(
  members: string | Array<string | { _id?: string }> | null | undefined
): string[] {
  if (!members) return [];
  if (Array.isArray(members))
    return members.map((m) => (typeof m === 'string' ? m : String(m._id))).map(String);
    if (typeof members === 'string' && members.trim().length) {
    try {
      const parsed = JSON.parse(members);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch (e) {
      return members.split(',').map((s) => String(s).trim()).filter(Boolean);
    }
  }
  return [];
}

function parseWorkspaceId(ws: string | { _id?: string } | null | undefined): string | null {
  if (!ws) return null;
  if (typeof ws === 'string') {
    const trimmed = ws.trim();
    try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'string') return parsed;
        const parsedObj = parsed as { _id?: string };
        if (parsedObj && typeof parsedObj._id === 'string') return String(parsedObj._id);
    } catch (e) {
      return trimmed;
    }
  }
  if (typeof ws === 'object' && ws && '_id' in ws) return String(ws._id);
  return null;
}

type CreateBoardBody = {
  title?: string;
  description?: string;
  members?: string | Array<string | { _id?: string }> ;
  workspace?: string | { _id?: string };
};

type UpdateBoardBody = {
  title?: string;
  description?: string;
  members?: string | Array<string | { _id?: string }> ;
};

export const createBoard = async (req: Request, res: Response) => {
  try {
    const { title, description, members, workspace } = req.body;
  const ownerId = req.user?._id;

  const membersList = parseMembersInput(members);
    const workspaceId = parseWorkspaceId(workspace);

    if (!workspaceId || !mongoose.isValidObjectId(String(workspaceId))) {
      return res.status(400).json({ message: 'workspace is required and must be a valid workspace id' });
    }

    interface CreateBoardInput {
      title?: string | undefined;
      description?: string | undefined;
      owner: mongoose.Types.ObjectId;
      members: mongoose.Types.ObjectId[];
      workspace: mongoose.Types.ObjectId;
    }

    if (!ownerId) return res.status(401).json({ message: 'Unauthorized' });

    const payload: CreateBoardInput = {
      title: typeof title === 'string' ? title : undefined,
      description: typeof description === 'string' ? description : undefined,
      owner: typeof ownerId === 'string' ? new mongoose.Types.ObjectId(ownerId) : (ownerId as mongoose.Types.ObjectId),
      members: (membersList || [])
        .map((m) => String(m).trim())
        .filter((s) => mongoose.isValidObjectId(s))
        .map((s) => new mongoose.Types.ObjectId(s)),
      workspace: new mongoose.Types.ObjectId(String(workspaceId)),
    };

    if (DEBUG) console.debug('createBoard payload ->', payload);
    const doc = await Board.create(payload);
    return res.status(201).json({ board: doc });
  } catch (error) {
    console.error('createBoard error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const listBoards = async (req: Request, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) 
      return res.status(401).json({ message: 'Unauthorized' });

  const { workspace } = req.query;
  const baseFilter = { $or: [{ owner: userId }, { members: userId }] } as FilterQuery<IBoard>;
    if (workspace && typeof workspace === 'string' && mongoose.isValidObjectId(workspace)) {
      baseFilter.workspace = new mongoose.Types.ObjectId(workspace);
    }

    if (DEBUG) console.debug('listBoards filter ->', baseFilter, 'debugId=', (req.headers['x-debug-id'] || 'none'));

    // populate workspace and members so client knows the workspace details and member profiles for each board
    const boards = await Board.find(baseFilter)
      .sort({ updatedAt: -1 })
      .populate('workspace', 'name')
      // populate owner and members so client can show avatars and names
      .populate('owner', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl');

    if (DEBUG) console.debug('listBoards result count ->', boards.length, 'debugId=', (req.headers['x-debug-id'] || 'none'));

    return res.status(200).json({ boards });
  } catch (error) {
    console.error('listBoards error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const getBoard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id))
       return res.status(400).json({ message: 'Invalid id' });

    const board = await Board.findById(id)
      .populate('owner', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl');
    if (!board) 
      return res.status(404).json({ message: 'Board not found' });

  const userId = req.user?._id?.toString();
    // Check ownership - board.owner can be ObjectId or populated User object
    const ownerId = typeof board.owner === 'object' && board.owner?._id 
      ? board.owner._id.toString() 
      : board.owner?.toString();
    const isOwner = ownerId === userId;
    
    // Check membership - board.members can be array of ObjectIds or populated User objects
    const membersArr = board.members as Array<
      mongoose.Types.ObjectId | { _id?: mongoose.Types.ObjectId | string } | string
    >;
    const isMember = (membersArr || []).some((member) => {
      let memberId: string | undefined;
      if (typeof member === 'string') memberId = member;
      else if (member instanceof mongoose.Types.ObjectId) memberId = member.toString();
      else if (member && typeof member === 'object' && '_id' in member) memberId = String((member as { _id?: mongoose.Types.ObjectId | string })._id);
      return memberId === userId;
    });
    
    if (!isOwner && !isMember)
       return res.status(403).json({ message: 'Forbidden' });

    const lists = await List.find({ boardId: id }).sort({ position: 1 });
    const cards = await Card.find({ boardId: id })
      .sort({ position: 1 })
      .populate('createdBy', 'displayName username avatarUrl')
      .populate('members', 'displayName username avatarUrl');
      
    // populate comment authors if comments exist
    await Card.populate(cards, { path: 'comments.author', select: 'displayName username avatarUrl' });

    return res.status(200).json({ board, lists, cards });
  } catch (error) {
    console.error('getBoard error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const updateBoard = async (req: Request & { body: UpdateBoardBody }, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id' });

    const board = await Board.findById(id);
    if (!board) return res.status(404).json({ message: 'Board not found' });

  const userId = req.user?._id?.toString();
    if (board.owner?.toString() !== userId) return res.status(403).json({ message: 'Only owner can update board' });
  const allowed: Partial<Pick<IBoard, 'title' | 'description' | 'members'>> = {};
    const { title, description, members } = req.body;
    if (typeof title === 'string') allowed.title = title;
    if (typeof description === 'string') allowed.description = description;

    // accept members as array or JSON-string or CSV string
    if (Array.isArray(members)) {
      // normalize array items to ObjectId (filter invalid)
      const arr = members
        .map((m) => (typeof m === 'string' ? m : String((m as { _id?: string })._id)))
        .map((s) => String(s).trim())
        .filter((s) => mongoose.isValidObjectId(s))
        .map((s) => new mongoose.Types.ObjectId(s));
      allowed.members = arr;
    } else if (typeof members === 'string' && members.trim().length) {
      let parsedMembers: string[] = [];
      try {
        const parsed = JSON.parse(members);
        if (Array.isArray(parsed)) parsedMembers = parsed;
      } catch (e) {
        parsedMembers = members.split(',').map((s) => s.trim()).filter(Boolean);
      }

      const cleaned: string[] = [];
      for (let m of parsedMembers) {
        if (typeof m !== 'string') continue;
        let c = m.trim();
        c = c.replace(/^['"]|['"]$/g, '');
        if (c.startsWith('<') && c.endsWith('>')) c = c.slice(1, -1).trim();
        c = c.trim();
        if (!mongoose.isValidObjectId(String(c))) {
          return res.status(400).json({ message: 'Invalid member id', fields: { members: `Invalid id: ${m}` } });
        }
        cleaned.push(c);
      }

      allowed.members = cleaned.map((s) => new mongoose.Types.ObjectId(s));
    }

    const updated = await Board.findByIdAndUpdate(id, { $set: allowed }, { new: true });
    return res.status(200).json({ board: updated });
  } catch (error) {
    console.error('updateBoard error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const deleteBoard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid id' });

    const board = await Board.findById(id);
    if (!board)
      return res.status(404).json({ message: 'Board not found' });

    const userId = req.user?._id?.toString();
    if (board.owner?.toString() !== userId) 
      return res.status(403).json({ message: 'Only owner can delete board' });

    // delete lists and cards belonging to this board
    await Promise.all([
      List.deleteMany({ boardId: id }),
      Card.deleteMany({ boardId: id }),
      Board.findByIdAndDelete(id),
    ]);

    return res.status(204).send();
  } catch (error) {
    console.error('deleteBoard error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export default {
  createBoard,
  listBoards,
  getBoard,
  updateBoard,
  deleteBoard,
};
