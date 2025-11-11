import express from 'express';
import listController from '../controllers/listController.js';
import { protectedRoute } from '../middlewares/authMiddleware.js';
import cardController from '../controllers/cardController.js';

const router = express.Router();

// Nested under boards for create/list
// Routes are mounted under /api/boards in server; use relative paths here
router.get('/:boardId/lists', protectedRoute, listController.getListsByBoard);
router.post('/:boardId/lists', protectedRoute, listController.createList);

// Operations on single list (mounted under /api/boards)
router.put('/lists/:id', protectedRoute, listController.updateList);
router.delete('/lists/:id', protectedRoute, listController.deleteList);

// Card endpoints (mounted under /api/boards)
router.post('/lists/:listId/cards', protectedRoute, cardController.createCard);
router.put('/cards/:id', protectedRoute, cardController.updateCard);
router.delete('/cards/:id', protectedRoute, cardController.deleteCard);
// Comments
router.post('/cards/:id/comments', protectedRoute, cardController.addComment);
router.delete('/cards/:cardId/comments/:commentId', protectedRoute, cardController.deleteComment);

export default router;
