import express from 'express';
import validateBody from '../validations/validateBody.js';
import { createWorkspaceSchema, updateWorkspaceSchema } from '../validations/workspace.validation.js';
import { createWorkspace, getWorkspaceById, listWorkspaces, migrateFixBoards, updateWorkspace, deleteWorkspace } from '../controllers/workspaceController.js';


const router = express.Router();

router.post('/', validateBody(createWorkspaceSchema), createWorkspace);
router.get('/', listWorkspaces);
router.get('/:id', getWorkspaceById);
router.put('/:id', validateBody(updateWorkspaceSchema), updateWorkspace);
router.delete('/:id', deleteWorkspace);
router.post('/migrate-fix', migrateFixBoards); // dev-only migration endpoint



export default router;
