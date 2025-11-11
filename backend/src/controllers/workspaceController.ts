import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Workspace } from '../models/Workspace.js';
import { Board } from '../models/Board.js';
import type { IWorkspace } from '../models/Workspace.js';
import type { IUser } from '../models/User.js';

export const createWorkspace = async (req: Request, res: Response) => {
  try {
    const { name, members } = req.body;
    const owner = req.user as (IUser & { _id?: string | mongoose.Types.ObjectId }) | undefined;
    const ownerId = owner?._id;
    if (!ownerId) return res.status(401).json({ message: 'Unauthorized' });

    // Normalize members array and ensure owner is also included as a string id list
    const membersList: string[] = Array.isArray(members) ? members.map(String) : [];
    const ownerIdStr = String(ownerId);
    if (!membersList.map(String).includes(ownerIdStr)) membersList.push(ownerIdStr);

    const doc = await Workspace.create({
      name,
      owner: new mongoose.Types.ObjectId(ownerIdStr),
      members: membersList.map((s) => new mongoose.Types.ObjectId(s)),
    });
    return res.status(201).json({ workspace: doc });
  } catch (error) {
    console.error('createWorkspace error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const listWorkspaces = async (req: Request, res: Response) => {
  try {
    const user = req.user as IUser | undefined;
    const userId = user?._id;
    if (!userId) 
      return res.status(401).json({ message: 'Unauthorized' });

    
    const boards = await Board.find({ $or: [{ owner: userId }, { members: userId }], workspace: { $exists: true, $ne: null } }).select('workspace').lean();
    const workspaceIdStrings = Array.from(new Set((boards as Array<{ workspace?: string | mongoose.Types.ObjectId }>)
      .map((b) => String(b.workspace)).filter(Boolean)));
    const workspaceObjectIds = workspaceIdStrings.map((s) => new mongoose.Types.ObjectId(s));

    const workspaces = await Workspace.find({
      $or: [
        { owner: userId },
        { members: userId },
        { _id: { $in: workspaceObjectIds } },
      ],
    }).sort({ updatedAt: -1 });

    return res.status(200).json({ workspaces });
  } catch (error) {
    console.error('listWorkspaces error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const getWorkspaceById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user as IUser | undefined;
    const userId = user?._id;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid workspace id' });
    }

    // Tìm workspace
    const workspace = await Workspace.findById(id);
    if (!workspace)
       return res.status(404).json({ message: 'Workspace not found' });

    //  Kiểm tra quyền truy cập (owner hoặc member)
    const isMemberOrOwner =
      workspace.owner?.toString() === String(userId) ||
      (workspace.members || []).map(String).includes(String(userId));
    if (!isMemberOrOwner)
       return res.status(403).json({ message: 'Forbidden' });

    // Lấy toàn bộ boards trong workspace đó
    const boards = await Board.find({ workspace: id }).sort({ updatedAt: -1 });

    return res.status(200).json({ workspace, boards });
  } catch (error) {
    console.error('getWorkspaceById error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const updateWorkspace = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid workspace id' });
    const user = req.user as IUser | undefined;
    const userId = user?._id;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const workspace = await Workspace.findById(id);
    if (!workspace)
      return res.status(404).json({ message: 'Workspace not found' });

    if (String(workspace.owner) !== String(userId))
      return res.status(403).json({ message: 'Only owner can update workspace' });

    const { name, members } = req.body;
    const updates: Partial<Pick<IWorkspace, 'name' | 'members'>> = {};
    if (typeof name === 'string' && name.trim().length >= 2) updates.name = name.trim();
    if (Array.isArray(members)) updates.members = members.map(String).filter((s) => mongoose.isValidObjectId(s)).map((s) => new mongoose.Types.ObjectId(s));

    const updated = await Workspace.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return res.status(200).json({ workspace: updated });
  } catch (error) {
    console.error('updateWorkspace error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const deleteWorkspace = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) 
      return res.status(400).json({ message: 'Invalid workspace id' });
    const user = req.user as IUser | undefined;
    const userId = user?._id;
    if (!userId) 
      return res.status(401).json({ message: 'Unauthorized' });

    const workspace = await Workspace.findById(id);
    if (!workspace) 
      return res.status(404).json({ message: 'Workspace not found' });

    if (String(workspace.owner) !== String(userId)) 
      return res.status(403).json({ message: 'Only owner can delete workspace' });

    // detach boards from this workspace (set workspace to null)
  await Board.updateMany({ workspace: id }, { $set: { workspace: null, updatedAt: new Date() } });

    await Workspace.findByIdAndDelete(id);

    return res.status(204).send();
  } catch (error) {
    console.error('deleteWorkspace error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

// Dev-only: migrate/fix boards that miss workspace or members
export const migrateFixBoards = async (req: Request, res: Response) => {
  try {
    // safety: only allow in non-production
    if ((process.env.NODE_ENV || 'development') === 'production') {
      return res.status(403).json({ message: 'Forbidden in production' });
    }

    // find boards missing workspace
    const boardsMissingWorkspace = await Board.find({ $or: [{ workspace: { $exists: false } }, { workspace: null }] });
    if (!boardsMissingWorkspace.length) {
      return res.status(200).json({ message: 'No boards missing workspace', modifiedCount: 0 });
    }

    // group board ids by owner
    const byOwner: Record<string, string[]> = {};
    for (const b of boardsMissingWorkspace) {
      const ownerId = String((b.owner || '').toString());
      if (!byOwner[ownerId]) byOwner[ownerId] = [];
      byOwner[ownerId].push(String(b._id));
    }

    let totalUpdated = 0;
    let totalMembersFixed = 0;

    for (const ownerId of Object.keys(byOwner)) {
      // try find an existing workspace for owner
      let ws = await Workspace.findOne({ owner: ownerId });
      if (!ws) {
        ws = await Workspace.create({ name: `Default workspace for ${ownerId}`, owner: ownerId, members: [ownerId] });
      }

      // update boards for this owner that still lack workspace
      const u = await Board.updateMany(
        { owner: ownerId, $or: [{ workspace: { $exists: false } }, { workspace: null }] },
        { $set: { workspace: ws._id, updatedAt: new Date() } }
      );
      const getModified = (r: { modifiedCount?: number; nModified?: number } | null | undefined) => {
        if (!r) return 0;
        if (typeof r.modifiedCount === 'number') return r.modifiedCount;
        if (typeof r.nModified === 'number') return r.nModified;
        return 0;
      };
      totalUpdated += getModified(u);

      // ensure boards for this owner have members (add owner if members empty)
      const m = await Board.updateMany(
        { owner: ownerId, $or: [{ members: { $exists: false } }, { members: { $size: 0 } }] },
        { $set: { members: [ownerId], updatedAt: new Date() } }
      );
      totalMembersFixed += getModified(m);
    }

    return res.status(200).json({ message: 'Migration finished', boardsAssigned: totalUpdated, membersFixed: totalMembersFixed });
  } catch (error) {
    console.error('migrateFixBoards error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export default {
  createWorkspace,
  listWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  deleteWorkspace,
  migrateFixBoards,
};
