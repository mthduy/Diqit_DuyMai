import express from 'express';
import validateBody from '../validations/validateBody.js';
import { createBoardSchema, updateBoardSchema } from '../validations/board.validation.js';
import { createBoard, listBoards, getBoard, updateBoard, deleteBoard } from '../controllers/boardController.js';
import listRoutes from './listRoute.js';

const router = express.Router();

router.post('/', validateBody(createBoardSchema), createBoard);
router.get('/', listBoards);
router.get('/:id', getBoard);
router.put('/:id', validateBody(updateBoardSchema), updateBoard);
router.delete('/:id', deleteBoard);

// Mount list routes (they are defined with full paths)
router.use('/', listRoutes);

export default router;
