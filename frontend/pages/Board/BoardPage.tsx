import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, MoreHorizontal, Bell, Star, Users, Grid3x3, Calendar, ArrowLeft, Filter, X, Clock } from "lucide-react";
import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/useAuthStore';
import { boardService } from '@/services/boardService';
import { listService } from '@/services/listService';
import { cardService } from '@/services/cardService';
import type { Board, ListItem, CardItem } from '@/types/board';

// helper to format relative time in Vietnamese (used for card createdAt)
function timeAgo(dateStr?: string) {
  if (!dateStr) return '';
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return '';
  const now = Date.now();
  const diff = Math.floor((now - then) / 1000); // seconds
  if (diff < 10) return 'vừa xong';
  if (diff < 60) return `${diff} giây trước`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} tháng trước`;
  const years = Math.floor(months / 12);
  return `${years} năm trước`;
}

const BoardPage = () => {
  const { id } = useParams();
  const [board, setBoard] = useState<Board | null>(null);
  const [lists, setLists] = useState<ListItem[]>([]);
  const [cards, setCards] = useState<CardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [showUserPreview, setShowUserPreview] = useState(false);
  const [showCreateList, setShowCreateList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const creatingRef = useRef(false);
  // UI states for edit/delete and card composer
  const [openListMenu, setOpenListMenu] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editListTitle, setEditListTitle] = useState('');
  const [showEditList, setShowEditList] = useState(false);

  const [showAddCard, setShowAddCard] = useState(false);
  const [addCardListId, setAddCardListId] = useState<string | null>(null);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardDesc, setNewCardDesc] = useState('');

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editCardTitle, setEditCardTitle] = useState('');
  const [editCardDesc, setEditCardDesc] = useState('');
  const [showEditCard, setShowEditCard] = useState(false);
  const [openCardMenu, setOpenCardMenu] = useState<string | null>(null);
  
  // Card detail modal
  const [showCardDetail, setShowCardDetail] = useState(false);
  const [detailCardId, setDetailCardId] = useState<string | null>(null);

  // Delete confirmation modal
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteCardId, setDeleteCardId] = useState<string | null>(null);
  
  // Delete list confirmation modal
  const [showDeleteListConfirm, setShowDeleteListConfirm] = useState(false);
  const [deleteListId, setDeleteListId] = useState<string | null>(null);
  
  // Filter state
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'incomplete'>('all');
  const [filterTime, setFilterTime] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // Member management state
  const [showMemberMenu, setShowMemberMenu] = useState(false);
  const [selectedCardForMember, setSelectedCardForMember] = useState<string | null>(null);

  // Label management state
  const [showLabelMenu, setShowLabelMenu] = useState(false);
  const [selectedCardForLabel, setSelectedCardForLabel] = useState<string | null>(null);
  const [newLabelText, setNewLabelText] = useState('');
  const [selectedLabelColor, setSelectedLabelColor] = useState('#3b82f6');

  // Comment state
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Predefined label colors
  const labelColors = [
    { name: 'Xanh dương', value: '#3b82f6' },
    { name: 'Xanh lá', value: '#10b981' },
    { name: 'Đỏ', value: '#ef4444' },
    { name: 'Vàng', value: '#f59e0b' },
    { name: 'Tím', value: '#8b5cf6' },
    { name: 'Hồng', value: '#ec4899' },
    { name: 'Cam', value: '#f97316' },
    { name: 'Xanh lơ', value: '#06b6d4' },
    { name: 'Xám', value: '#6b7280' },
  ];

  const createLocalList = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (creatingRef.current) return;
    if (!newListTitle.trim() || (newListTitle.trim().length < 2)) {
      toast.error('Tiêu đề danh sách phải có ít nhất 2 ký tự');
      return;
    }
    try {
      creatingRef.current = true;
      // If board exists on server, persist the list; otherwise fallback to local temp list
      if (board && board._id) {
        const result = await listService.create(String(board._id), newListTitle.trim(), lists.length);
        if (result.list) {
          setLists((s) => [...s, result.list]);
          toast.success(result.message || 'Tạo danh sách thành công');
        }
      } else {
        const id = `temp-${Date.now()}`;
        const boardId = board?._id || String(id);
        const position = lists.length;
        const list: ListItem = { _id: id, title: newListTitle.trim(), boardId, position };
        setLists((s) => [...s, list]);
        toast.success('Tạo danh sách thành công');
      }
      setNewListTitle('');
      setShowCreateList(false);
    } catch (err) {
      console.error('create local list error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Tạo danh sách thất bại';
      toast.error(errorMsg);
    } finally {
      creatingRef.current = false;
    }
  };

  // Edit list
  const handleEditListSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingListId) return;
    try {
      const result = await listService.update(editingListId, { title: editListTitle });
      setLists((s) => s.map((l) => (String(l._id) === String(result.list._id) ? result.list : l)));
      setShowEditList(false);
      setEditingListId(null);
      setEditListTitle('');
      toast.success(result.message);
    } catch (err) {
      console.error('update list error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Cập nhật danh sách thất bại';
      toast.error(errorMsg);
    }
  };

  // Add card
  const handleAddCardSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!addCardListId) return;
    try {
      const position = cards.filter((c) => String(c.listId) === String(addCardListId)).length;
      const result = await cardService.create(addCardListId, newCardTitle.trim(), position, newCardDesc.trim());
      setCards((s) => [...s, result.card]);
      setNewCardTitle('');
      setNewCardDesc('');
      setShowAddCard(false);
      setAddCardListId(null);
      toast.success(result.message);
    } catch (err) {
      console.error('create card error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Tạo thẻ thất bại';
      toast.error(errorMsg);
    }
  };

  // Edit card
  const handleEditCardSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingCardId) return;
    try {
      const result = await cardService.update(editingCardId, { title: editCardTitle, description: editCardDesc });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      setShowEditCard(false);
      setEditingCardId(null);
      setEditCardTitle('');
      setEditCardDesc('');
      toast.success(result.message);
    } catch (err) {
      console.error('update card error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Cập nhật thẻ thất bại';
      toast.error(errorMsg);
    }
  };

  const handleDeleteCard = async () => {
    if (!deleteCardId) return;
    try {
      const result = await cardService.remove(deleteCardId);
      setCards((s) => s.filter((c) => String(c._id) !== String(deleteCardId)));
      setShowEditCard(false);
      setEditingCardId(null);
      setShowDeleteConfirm(false);
      setDeleteCardId(null);
      toast.success(result.message);
    } catch (err) {
      console.error('delete card error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Xóa thẻ thất bại';
      toast.error(errorMsg);
    }
  };

  const handleDeleteList = async () => {
    if (!deleteListId) return;
    try {
      const result = await listService.remove(deleteListId);
      setLists((s) => s.filter((l) => String(l._id) !== String(deleteListId)));
      setCards((s) => s.filter((c) => String(c.listId) !== String(deleteListId)));
      setShowDeleteListConfirm(false);
      setDeleteListId(null);
      toast.success(result.message);
    } catch (err) {
      console.error('delete list error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Xóa danh sách thất bại';
      toast.error(errorMsg);
    }
  };

  const handleToggleComplete = async (cardId: string, currentStatus: boolean) => {
    try {
      const result = await cardService.update(cardId, { completed: !currentStatus });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      toast.success(result.message);
    } catch (err) {
      console.error('toggle complete error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Cập nhật trạng thái thất bại';
      toast.error(errorMsg);
    }
  };

  const handleAddMember = async (cardId: string, memberId: string) => {
    try {
      const card = cards.find((c) => String(c._id) === String(cardId));
      if (!card) return;
      
      const currentMembers = card.members || [];
      const memberIds = currentMembers.map((m) => typeof m === 'string' ? m : m._id).filter(Boolean) as string[];
      
      if (memberIds.includes(memberId)) {
        toast.info('Thành viên đã có trong thẻ');
        return;
      }

      const updatedMembers = [...memberIds, memberId];
      const result = await cardService.update(cardId, { members: updatedMembers });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      toast.success('Đã thêm thành viên vào thẻ');
    } catch (err) {
      console.error('add member error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Thêm thành viên thất bại';
      toast.error(errorMsg);
    }
  };

  const handleRemoveMember = async (cardId: string, memberId: string) => {
    try {
      const card = cards.find((c) => String(c._id) === String(cardId));
      if (!card) return;
      
      const currentMembers = card.members || [];
      const memberIds = currentMembers.map((m) => typeof m === 'string' ? m : m._id).filter(Boolean) as string[];
      
      const updatedMembers = memberIds.filter((id) => String(id) !== String(memberId));
      const result = await cardService.update(cardId, { members: updatedMembers });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      toast.success('Đã xóa thành viên khỏi thẻ');
    } catch (err) {
      console.error('remove member error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Xóa thành viên thất bại';
      toast.error(errorMsg);
    }
  };

  const handleAddLabel = async (cardId: string, labelText: string) => {
    try {
      if (!labelText.trim()) {
        toast.error('Vui lòng nhập tên nhãn');
        return;
      }

      const card = cards.find((c) => String(c._id) === String(cardId));
      if (!card) return;
      
      const currentLabels = card.labels || [];
      const labelWithColor = `${selectedLabelColor}:${labelText.trim()}`;
      
      if (currentLabels.includes(labelWithColor)) {
        toast.info('Nhãn này đã tồn tại');
        return;
      }

      const updatedLabels = [...currentLabels, labelWithColor];
      const result = await cardService.update(cardId, { labels: updatedLabels });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      setNewLabelText('');
      toast.success('Đã thêm nhãn');
    } catch (err) {
      console.error('add label error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Thêm nhãn thất bại';
      toast.error(errorMsg);
    }
  };

  const handleRemoveLabel = async (cardId: string, label: string) => {
    try {
      const card = cards.find((c) => String(c._id) === String(cardId));
      if (!card) return;
      
      const currentLabels = card.labels || [];
      const updatedLabels = currentLabels.filter((l) => l !== label);
      
      const result = await cardService.update(cardId, { labels: updatedLabels });
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      toast.success('Đã xóa nhãn');
    } catch (err) {
      console.error('remove label error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Xóa nhãn thất bại';
      toast.error(errorMsg);
    }
  };

  // Comments
  const handlePostComment = async (cardId: string) => {
    try {
      if (!cardId) return;
      if (!commentText.trim()) {
        toast.error('Vui lòng nhập bình luận');
        return;
      }
      setPostingComment(true);
      const result = await cardService.postComment(cardId, commentText.trim());
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      setCommentText('');
      toast.success(result.message || 'Đã thêm bình luận');
    } catch (err) {
      console.error('post comment error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Thêm bình luận thất bại';
      toast.error(errorMsg);
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (cardId: string, commentId: string) => {
    try {
      if (!cardId || !commentId) return;
      const result = await cardService.deleteComment(cardId, commentId);
      setCards((s) => s.map((c) => (String(c._id) === String(result.card._id) ? result.card : c)));
      toast.success(result.message || 'Đã xóa bình luận');
    } catch (err) {
      console.error('delete comment error', err);
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Xóa bình luận thất bại';
      toast.error(errorMsg);
    }
  };

  // Parse label to get color and text
  const parseLabel = (label: string) => {
    const parts = label.split(':');
    if (parts.length === 2) {
      return { color: parts[0], text: parts[1] };
    }
    return { color: '#6b7280', text: label };
  };

  // Filter cards based on completion status and time
  const getFilteredCards = (listId: string) => {
    let listCards = cards.filter((c) => String(c.listId) === String(listId));
    
    // Filter by completion status
    if (filterStatus === 'completed') {
      listCards = listCards.filter((c) => c.completed === true);
    } else if (filterStatus === 'incomplete') {
      listCards = listCards.filter((c) => !c.completed);
    }

    // Filter by time
    if (filterTime !== 'all' && listCards.length > 0) {
      const now = Date.now();
      const oneDayMs = 24 * 60 * 60 * 1000;
      
      listCards = listCards.filter((c) => {
        if (!c.createdAt) return false;
        const cardTime = new Date(c.createdAt).getTime();
        const diff = now - cardTime;
        
        if (filterTime === 'today') {
          return diff < oneDayMs;
        } else if (filterTime === 'week') {
          return diff < (7 * oneDayMs);
        } else if (filterTime === 'month') {
          return diff < (30 * oneDayMs);
        }
        return true;
      });
    }
    
    return listCards;
  };

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        const data = await boardService.get(id);
        setBoard(data.board);
        setLists(data.lists || []);
        setCards(data.cards || []);
      } catch (err) {
        console.error('load board error', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // close filter menu when click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showFilterMenu && !target.closest('.filter-menu-container')) {
        setShowFilterMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFilterMenu]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-purple">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-foreground font-semibold text-lg">Đang tải bảng...</p>
        </div>
      </div>
    );
  }

  // list accent classes are defined in global CSS (.list-accent-1 .. .list-accent-5)

  return (
    <div className="flex flex-col h-screen bg-gradient-purple">
      {/* Compact Modern Header */}
      <header className="glass-strong px-6 py-3.5 flex items-center justify-between shadow-glow border-b border-border/50">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => navigate(-1)} 
            className="hover:bg-muted rounded-xl transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-chat flex items-center justify-center shadow-soft">
              <Grid3x3 className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold text-foreground">KanbanX</span>
          </div>

          <div className="h-8 w-px bg-border mx-2"></div>

          <h1 className="text-xl font-bold text-foreground truncate max-w-md">
            {board?.title || 'My Board'}
          </h1>
        </div>
        {/* Board Members Avatars */}
          {board?.members && Array.isArray(board.members) && board.members.length > 0 && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <div className="flex -space-x-2">
                {board.members.slice(0, 5).map((member, idx) => {
                  const memberObj = typeof member === 'object' ? member : null;
                  if (!memberObj) return null;
                  
                  const displayName = memberObj.displayName || memberObj.username || 'U';
                  const initial = displayName[0]?.toUpperCase() || 'U';
                  
                  return (
                    <div
                      key={idx}
                      className="w-7 h-7 rounded-full border-2 border-card flex items-center justify-center text-white text-xs font-bold hover:scale-110 transition-transform cursor-pointer"
                      style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                      title={displayName}
                    >
                      {memberObj.avatarUrl ? (
                        <img src={memberObj.avatarUrl} alt={displayName} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        initial
                      )}
                    </div>
                  );
                })}
                {board.members.length > 5 && (
                  <div className="w-7 h-7 rounded-full border-2 border-card bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground hover:scale-110 transition-transform cursor-pointer">
                    +{board.members.length - 5}
                  </div>
                )}
              </div>
            </div>
          )}

        <div className="flex items-center gap-2">
          <div className="relative filter-menu-container">
            <Button 
              variant="outline" 
              size="sm"
              className={`glass border-border hover:bg-accent rounded-xl h-9 px-3 ${
                (filterStatus !== 'all' || filterTime !== 'all') ? 'bg-primary/10 border-primary/30' : ''
              }`}
              onClick={() => setShowFilterMenu(!showFilterMenu)}
            >
              <Filter className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">
                {filterStatus === 'all' && filterTime === 'all' && 'Lọc'}
                {filterStatus !== 'all' && filterTime === 'all' && (
                  filterStatus === 'completed' ? 'Hoàn thành' : 'Chưa hoàn thành'
                )}
                {filterStatus === 'all' && filterTime !== 'all' && (
                  filterTime === 'today' ? 'Hôm nay' : filterTime === 'week' ? '7 ngày' : '30 ngày'
                )}
                {filterStatus !== 'all' && filterTime !== 'all' && (
                  `${filterStatus === 'completed' ? 'Hoàn' : 'Chưa'} · ${
                    filterTime === 'today' ? 'Hôm nay' : filterTime === 'week' ? '7d' : '30d'
                  }`
                )}
              </span>
            </Button>

            {/* Filter Dropdown Menu */}
            {showFilterMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-xl shadow-glow z-9999 overflow-hidden">
                {/* Status Filter Section */}
                <div className="border-b border-border">
                  <div className="px-4 py-2 bg-muted/50">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase">Trạng thái</h4>
                  </div>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterStatus === 'all' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterStatus('all');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                      <path d="M9 3v18" />
                    </svg>
                    Tất cả thẻ
                  </button>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterStatus === 'completed' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterStatus('completed');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Đã hoàn thành
                  </button>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterStatus === 'incomplete' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterStatus('incomplete');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                    </svg>
                    Chưa hoàn thành
                  </button>
                </div>

                {/* Time Filter Section */}
                <div>
                  <div className="px-4 py-2 bg-muted/50">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase">Thời gian tạo</h4>
                  </div>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterTime === 'all' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterTime('all');
                    }}
                  >
                    <Calendar className="w-4 h-4" />
                    Tất cả
                  </button>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterTime === 'today' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterTime('today');
                    }}
                  >
                    <Clock className="w-4 h-4" />
                    Hôm nay
                  </button>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterTime === 'week' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterTime('week');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    7 ngày qua
                  </button>
                  <button
                    className={`w-full text-left px-4 py-2.5 hover:bg-muted transition-colors flex items-center gap-3 text-sm ${
                      filterTime === 'month' ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground'
                    }`}
                    onClick={() => {
                      setFilterTime('month');
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                      <line x1="16" x2="16" y1="2" y2="6" />
                      <line x1="8" x2="8" y1="2" y2="6" />
                      <line x1="3" x2="21" y1="10" y2="10" />
                    </svg>
                    30 ngày qua
                  </button>
                </div>

                {/* Apply/Reset Buttons */}
                <div className="border-t border-border p-2 flex gap-2">
                  <button
                    className="flex-1 px-3 py-2 text-xs bg-muted hover:bg-muted/80 rounded-lg transition-colors"
                    onClick={() => {
                      setFilterStatus('all');
                      setFilterTime('all');
                      setShowFilterMenu(false);
                    }}
                  >
                    Đặt lại
                  </button>
                  <button
                    className="flex-1 px-3 py-2 text-xs bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg transition-colors font-medium"
                    onClick={() => {
                      setShowFilterMenu(false);
                    }}
                  >
                    Áp dụng
                  </button>
                </div>
              </div>
            )}
          </div>

          <Button 
            onClick={() => setShowCreateList(true)} 
            className="bg-gradient-chat text-primary-foreground shadow-glow hover:shadow-glow rounded-xl h-9 px-4 font-medium"
          >
            <Plus className="w-4 h-4 mr-2" />
            Thêm danh sách mới
          </Button>

          <div className="h-8 w-px bg-border mx-1"></div>

          <Button variant="ghost" size="icon" className="hover:bg-muted rounded-xl relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full status-online"></span>
          </Button>

          <div className="relative">
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 bg-gradient-chat rounded-xl shadow-soft hover:shadow-glow transition-all cursor-pointer"
              onMouseEnter={() => setShowUserPreview(true)}
              onMouseLeave={() => setShowUserPreview(false)}
              onClick={() => navigate('/profile')}
            >
              <div className="w-7 h-7 bg-white rounded-lg flex items-center justify-center overflow-hidden">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-primary font-bold text-xs">{(user?.username?.[0] || 'U').toUpperCase()}</span>
                )}
              </div>
            </div>

            {showUserPreview && (
              <div className="absolute right-0 top-full mt-2 z-100">
                <Card className="w-64 glass-strong shadow-glow border-border message-bounce">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden shrink-0">
                        {user?.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-chat flex items-center justify-center text-white font-bold text-sm">
                            {(user?.username?.[0] || 'U').toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold truncate text-sm">{user?.displayName || user?.username}</h4>
                        <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-border">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium">Điện thoại:</span>
                        <span className="text-foreground">{user?.phone || 'Chưa cập nhật'}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Board Info Bar */}
      <div className="px-6 py-3 glass border-b border-border/50 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-primary rounded-full status-online"></div>
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{lists.length}</span> danh sách
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-online rounded-full status-online"></div>
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{cards.length}</span> thẻ
            </span>
          </div>
          {(filterStatus !== 'all' || filterTime !== 'all') && (
            <div className="flex items-center gap-2 flex-wrap">
              {filterStatus !== 'all' && (
                <div className="flex items-center gap-2 px-3 py-1 bg-primary/10 rounded-lg border border-primary/30">
                  <Filter className="w-3 h-3 text-primary" />
                  <span className="text-xs text-primary font-medium">
                    {filterStatus === 'completed' && 'Hoàn thành'}
                    {filterStatus === 'incomplete' && 'Chưa hoàn thành'}
                  </span>
                  <button 
                    onClick={() => setFilterStatus('all')}
                    className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors"
                    aria-label="Xóa bộ lọc trạng thái"
                  >
                    <X className="w-3 h-3 text-primary" />
                  </button>
                </div>
              )}
              {filterTime !== 'all' && (
                <div className="flex items-center gap-2 px-3 py-1 bg-online/10 rounded-lg border border-online/30">
                  <Clock className="w-3 h-3 text-online" />
                  <span className="text-xs text-online font-medium">
                    {filterTime === 'today' && 'Hôm nay'}
                    {filterTime === 'week' && '7 ngày qua'}
                    {filterTime === 'month' && '30 ngày qua'}
                  </span>
                  <button 
                    onClick={() => setFilterTime('all')}
                    className="ml-1 hover:bg-online/20 rounded-full p-0.5 transition-colors"
                    aria-label="Xóa bộ lọc thời gian"
                  >
                    <X className="w-3 h-3 text-online" />
                  </button>
                </div>
              )}
            </div>
          )}
          
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="text-amber-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg h-8">
            <Star className="w-4 h-4 mr-1" />
            Đánh dấu
          </Button>
          <Button variant="outline" size="sm" className="glass border-border hover:bg-accent rounded-lg h-8">
            <Users className="w-4 h-4 mr-1" />
            Chia sẻ
          </Button>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden">
        <div className="h-full px-6 py-5 flex gap-4 min-w-min">
          {lists.length === 0 ? (
            <div className="flex items-center justify-center w-full h-full">
              <div className="text-center">
                <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Grid3x3 className="w-10 h-10 text-muted-foreground" />
                </div>
                <p className="text-foreground font-semibold mb-2">Chưa có danh sách nào</p>
                <p className="text-muted-foreground text-sm mb-4">Tạo danh sách đầu tiên để bắt đầu</p>
                <Button onClick={() => setShowCreateList(true)} className="bg-gradient-chat text-primary-foreground shadow-glow">
                  <Plus className="w-4 h-4 mr-2" />
                  Tạo danh sách
                </Button>
              </div>
            </div>
          ) : (
            <>
              {lists.map((list, index) => {
                const listCards = getFilteredCards(String(list._id));
                const totalCards = cards.filter((c) => String(c.listId) === String(list._id)).length;
                const accentClass = `list-accent-${(index % 5) + 1}`;

                return (
                  <div key={list._id} className="shrink-0 w-80 flex flex-col h-full">
                    {/* Light container wrapping header + cards */}
                    <div className="h-full rounded-xl bg-muted/20 p-3 flex flex-col border border-border/40 shadow-sm">
                      {/* List Header - Compact */}
                      <div className="bg-card rounded-xl shadow-soft border border-border mb-3 shrink-0">
                        <div className={`h-1 ${accentClass}`} style={{ borderRadius: '0.75rem 0.75rem 0 0' }}></div>
                        <div className="px-3 py-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${accentClass}`}></div>
                            <h2 className="font-bold text-card-foreground text-sm truncate">{list.title}</h2>
                            <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full shrink-0">
                              {filterStatus === 'all' ? totalCards : `${listCards.length}/${totalCards}`}
                            </span>
                          </div>
                         
                            <div className="relative">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 hover:bg-muted rounded-lg shrink-0"
                                onClick={() => setOpenListMenu(openListMenu === String(list._id) ? null : String(list._id))}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>

                              {openListMenu === String(list._id) && (
                                <div className="absolute right-0 mt-2 w-40 bg-card border border-border rounded-lg shadow-lg z-50 p-2">
                                  <button
                                    className="w-full text-left px-3 py-2 rounded hover:bg-muted text-sm"
                                    onClick={() => {
                                      setEditingListId(String(list._id));
                                      setEditListTitle(list.title);
                                      setShowEditList(true);
                                      setOpenListMenu(null);
                                    }}
                                  >
                                    Sửa danh sách
                                  </button>
                                  <button
                                    className="w-full text-left px-3 py-2 rounded hover:bg-muted text-sm text-destructive"
                                    onClick={() => {
                                      setOpenListMenu(null);
                                      setDeleteListId(String(list._id));
                                      setShowDeleteListConfirm(true);
                                    }}
                                  >
                                    Xóa danh sách
                                  </button>
                                  <button
                                    className="w-full text-left px-3 py-2 rounded hover:bg-muted text-sm"
                                    onClick={() => {
                                      setAddCardListId(String(list._id));
                                      setShowAddCard(true);
                                      setOpenListMenu(null);
                                    }}
                                  >
                                    Thêm thẻ
                                  </button>
                                </div>
                              )}
                            </div>
                        </div>
                      </div>

                      {/* Cards - Scrollable */}
                      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2.5 pr-1 pb-2">
                      
                        {listCards.map((task) => (
                          <div key={task._id} className="relative">
                            <Card 
                              className="group bg-card hover:shadow-glow transition-all duration-300 border border-border hover:border-primary rounded-xl overflow-hidden cursor-pointer"
                              onClick={() => {
                                setDetailCardId(String(task._id));
                                setShowCardDetail(true);
                              }}
                            >
                              <div className="p-3.5">
                                <div className="flex items-start justify-between gap-2 mb-3">
                                  <div className="flex items-start gap-2 flex-1">
                                    {/* Checkbox for completion */}
                                    <input
                                      type="checkbox"
                                      checked={task.completed || false}
                                      onChange={(e) => {
                                        e.stopPropagation();
                                        handleToggleComplete(String(task._id), task.completed || false);
                                      }}
                                      onClick={(e) => e.stopPropagation()}
                                      className="mt-0.5 w-4 h-4 rounded border-2 border-muted-foreground/40 text-primary focus:ring-2 focus:ring-primary/30 cursor-pointer shrink-0"
                                    />
                                    <p className={`text-sm font-medium leading-relaxed flex-1 ${task.completed ? 'line-through text-muted-foreground' : 'text-card-foreground'}`}>
                                      {task.title}
                                    </p>
                                  </div>
                                  
                                  {/* Card Menu Button */}
                                  <div className="relative">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6 hover:bg-muted rounded-lg shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenCardMenu(openCardMenu === String(task._id) ? null : String(task._id));
                                      }}
                                    >
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      >
                                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                        <path d="m15 5 4 4" />
                                      </svg>
                                    </Button>

                                    {/* Dropdown Menu */}
                                    {openCardMenu === String(task._id) && (
                                      <div className="absolute right-full mr-2 top-0 w-48 bg-card border border-border rounded-xl shadow-glow z-50 overflow-hidden">
                                        <button
                                          className="w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center gap-3 text-sm text-foreground"
                                          onClick={() => {
                                            setDetailCardId(String(task._id));
                                            setShowCardDetail(true);
                                            setOpenCardMenu(null);
                                          }}
                                        >
                                          <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          >
                                            <rect width="18" height="18" x="3" y="3" rx="2" />
                                            <path d="M9 3v18" />
                                            <rect width="6" height="6" x="15" y="9" rx="1" />
                                          </svg>
                                          Mở Thẻ
                                        </button>
                                        <button
                                          className="w-full text-left px-4 py-3 hover:bg-muted transition-colors flex items-center gap-3 text-sm text-foreground"
                                          onClick={() => {
                                            setEditingCardId(String(task._id));
                                            setEditCardTitle(task.title);
                                            setEditCardDesc(task.description || '');
                                            setShowEditCard(true);
                                            setOpenCardMenu(null);
                                          }}
                                        >
                                          <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          >
                                            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                            <path d="m15 5 4 4" />
                                          </svg>
                                          Chỉnh sửa thẻ
                                        </button>
                                        <button
                                          className="w-full text-left px-4 py-3 hover:bg-destructive/10 transition-colors flex items-center gap-3 text-sm text-destructive"
                                          onClick={() => {
                                            setOpenCardMenu(null);
                                            setDeleteCardId(String(task._id));
                                            setShowDeleteConfirm(true);
                                          }}
                                        >
                                          <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          >
                                            <path d="M3 6h18" />
                                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                          </svg>
                                          Xóa thẻ
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Labels Display */}
                                {task.labels && task.labels.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 px-3.5 pb-2">
                                    {task.labels.map((label, idx) => {
                                      const { color, text } = parseLabel(label);
                                      return (
                                        <span
                                          key={idx}
                                          className="text-xs px-2 py-0.5 rounded-md font-medium text-white"
                                          style={{ backgroundColor: color }}
                                        >
                                          {text}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}

                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    {/* Display members */}
                                    <div className="flex -space-x-1.5">
                                      {task.members && task.members.length > 0 ? (
                                        <>
                                          {task.members.slice(0, 3).map((member, idx) => {
                                            const memberObj = typeof member === 'object' ? member : null;
                                            if (!memberObj) return null;
                                            
                                            const displayName = memberObj.displayName || memberObj.username || 'U';
                                            const initial = displayName[0]?.toUpperCase() || 'U';
                                            
                                            return (
                                              <div 
                                                key={idx}
                                                className="w-6 h-6 rounded-full border-2 border-card flex items-center justify-center text-white text-xs font-bold"
                                                style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                                                title={displayName}
                                              >
                                                {memberObj.avatarUrl ? (
                                                  <img 
                                                    src={memberObj.avatarUrl} 
                                                    alt={displayName} 
                                                    className="w-full h-full rounded-full object-cover" 
                                                  />
                                                ) : (
                                                  initial
                                                )}
                                              </div>
                                            );
                                          })}
                                          {task.members.length > 3 && (
                                            <div 
                                              className="w-6 h-6 rounded-full border-2 border-card bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground"
                                              title={`+${task.members.length - 3} thành viên khác`}
                                            >
                                              +{task.members.length - 3}
                                            </div>
                                          )}
                                        </>
                                      ) : task.createdBy ? (
                                        <div 
                                          className="w-6 h-6 rounded-full border-2 border-card flex items-center justify-center text-white text-xs font-bold"
                                          style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                                          title={task.createdBy.displayName || task.createdBy.username || 'User'}
                                        >
                                          {task.createdBy.avatarUrl ? (
                                            <img 
                                              src={task.createdBy.avatarUrl} 
                                              alt={task.createdBy.displayName || task.createdBy.username} 
                                              className="w-full h-full rounded-full object-cover" 
                                            />
                                          ) : (
                                            (task.createdBy.displayName || task.createdBy.username || 'U')[0].toUpperCase()
                                          )}
                                        </div>
                                      ) : (
                                        <div 
                                          className="w-6 h-6 rounded-full border-2 border-card flex items-center justify-center text-white text-xs font-bold"
                                          style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                                        >
                                          U
                                        </div>
                                      )}
                                    </div>
                                    {task.completed && (
                                      <span className="text-xs px-2 py-0.5 rounded-full bg-online/20 text-online font-medium flex items-center gap-1">
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          width="12"
                                          height="12"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="3"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        >
                                          <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                        Hoàn thành
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 text-muted-foreground">
                                    <Calendar className="w-3 h-3" />
                                    <span className="text-xs">{timeAgo(task.createdAt) || 'Mới tạo'}</span>
                                  </div>
                                </div>
                              </div>

                              <div className={`h-0.5 opacity-0 group-hover:opacity-100 transition-opacity ${accentClass}`}></div>
                            </Card>
                          </div>
                        ))}

                      <button
                        className="w-full p-3 text-left text-muted-foreground/90 hover:text-muted-foreground hover:bg-muted/50 rounded-xl border-2 border-dashed border-border/50 transition-all"
                        onClick={() => {
                          setAddCardListId(String(list._id));
                          setShowAddCard(true);
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <Plus className="w-4 h-4" />
                          <span className="text-sm font-medium">Thêm thẻ</span>
                        </div>
                      </button>
                    </div>
                    </div>
                  </div>
                );
              })}

              {/* Add List Button */}
              <div className="shrink-0 w-80">
                <button 
                  onClick={() => setShowCreateList(true)}
                  className="w-full h-32 glass border-2 border-dashed border-border hover:border-primary hover:bg-accent rounded-xl transition-all duration-300 group"
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-10 h-10 bg-accent group-hover:bg-primary-glow rounded-xl flex items-center justify-center transition-colors">
                      <Plus className="w-5 h-5 text-primary" />
                    </div>
                    <span className="text-sm font-semibold text-muted-foreground group-hover:text-primary transition-colors">
                      Thêm danh sách
                    </span>
                  </div>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create List Modal */}
      {showCreateList && createPortal(
        <div className="fixed inset-0 z-100 flex items-center justify-center animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreateList(false)} />
          <form onSubmit={createLocalList} className="relative w-full max-w-md glass-strong p-6 rounded-2xl shadow-glow border border-border animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-chat flex items-center justify-center">
                  <Plus className="w-4 h-4 text-primary-foreground" />
                </div>
                Tạo danh sách mới
              </h3>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowCreateList(false)}
                className="hover:bg-muted rounded-lg"
                type="button"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-foreground block mb-2">
                  Tiêu đề danh sách
                </label>
                <Input 
                  value={newListTitle} 
                  onChange={(e) => setNewListTitle(e.target.value)} 
                  placeholder="Ví dụ: To do, In Progress, Done..." 
                  className="glass border-border focus:ring-2 focus:ring-primary/30 h-11 rounded-xl"
                  autoFocus
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button 
                variant="ghost" 
                onClick={() => setShowCreateList(false)} 
                type="button"
                className="hover:bg-muted rounded-xl px-5"
              >
                Hủy
              </Button>
              <Button 
                type="submit" 
                className="bg-gradient-chat text-primary-foreground shadow-glow px-6 rounded-xl"
              >
                Tạo danh sách
              </Button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Edit List Modal */}
      {showEditList && editingListId && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowEditList(false)} />
          <form onSubmit={handleEditListSubmit} className="relative w-full max-w-md glass-strong p-6 rounded-2xl shadow-glow border border-border animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-chat flex items-center justify-center">
                  <Plus className="w-4 h-4 text-primary-foreground" />
                </div>
                Sửa danh sách
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setShowEditList(false)} className="hover:bg-muted rounded-lg" type="button">
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div>
              <label className="text-sm font-semibold text-foreground block mb-2">Tiêu đề danh sách</label>
              <Input value={editListTitle} onChange={(e) => setEditListTitle(e.target.value)} className="glass border-border h-11 rounded-xl" autoFocus />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setShowEditList(false)} type="button" className="hover:bg-muted rounded-xl px-5">Hủy</Button>
              <Button type="submit" className="bg-gradient-chat text-primary-foreground shadow-glow px-6 rounded-xl">Lưu</Button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Add Card Modal */}
      {showAddCard && addCardListId && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowAddCard(false)} />
                <form onSubmit={handleAddCardSubmit} className="relative w-full max-w-md glass-strong p-6 rounded-2xl shadow-glow border border-border animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-chat flex items-center justify-center">
                  <Plus className="w-4 h-4 text-primary-foreground" />
                </div>
                Tạo thẻ mới
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setShowAddCard(false)} className="hover:bg-muted rounded-lg" type="button">
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-foreground block mb-2">Tiêu đề thẻ</label>
                <Input value={newCardTitle} onChange={(e) => setNewCardTitle(e.target.value)} placeholder="Tiêu đề" className="glass border-border h-11 rounded-xl" autoFocus />
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground block mb-2">Mô tả</label>
                <textarea value={newCardDesc} onChange={(e) => setNewCardDesc(e.target.value)} placeholder="Mô tả (tuỳ chọn)" className="w-full min-h-24 p-3 glass border-border rounded-xl" />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setShowAddCard(false)} type="button" className="hover:bg-muted rounded-xl px-5">Hủy</Button>
              <Button type="submit" className="bg-gradient-chat text-primary-foreground shadow-glow px-6 rounded-xl">Tạo</Button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Card Detail Modal */}
      {showCardDetail && detailCardId && (() => {
        const card = cards.find((c) => c._id === detailCardId);
        
        if (!card) return null;

        return createPortal(
          <div className="fixed inset-0 bg-background/95 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-glass-strong border border-border/40 rounded-2xl shadow-glow w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
              {/* Header */}
              <div className="flex items-start gap-3 p-6 border-b border-border/30">
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-foreground mb-2">{card.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    Trong danh sách <span className="font-medium text-foreground">
                      {lists.find((l) => l._id === card.listId)?.title}
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowCardDetail(false);
                    setDetailCardId(null);
                  }}
                  className="p-2 hover:bg-accent/50 rounded-lg transition-colors"
                  aria-label="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content - 2 columns layout */}
              <div className="flex-1 overflow-y-auto flex gap-4 p-6">
                {/* Left column - Main content */}
                <div className="flex-1 space-y-6">
                  
                  {/* Members Section */}
                  {card.members && card.members.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        Thành viên
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {card.members.map((member, idx) => {
                          const memberObj = typeof member === 'object' ? member : null;
                          if (!memberObj) return null;
                          
                          const displayName = memberObj.displayName || memberObj.username || 'User';
                          const initial = displayName[0]?.toUpperCase() || 'U';
                          
                          return (
                            <div key={idx} className="flex items-center gap-2 px-3 py-1.5 bg-accent/30 rounded-lg group">
                              <div 
                                className="w-6 h-6 rounded-full border-2 border-primary/30 flex items-center justify-center text-white text-xs font-bold overflow-hidden"
                                style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                              >
                                {memberObj.avatarUrl ? (
                                  <img 
                                    src={memberObj.avatarUrl} 
                                    alt={displayName} 
                                    className="w-full h-full object-cover" 
                                  />
                                ) : (
                                  initial
                                )}
                              </div>
                              <span className="text-sm text-foreground">{displayName}</span>
                              <button
                                onClick={() => handleRemoveMember(String(card._id), String(memberObj._id))}
                                className="ml-1 opacity-0 group-hover:opacity-100 hover:bg-destructive/20 rounded-full p-0.5 transition-all"
                                title="Xóa khỏi thẻ"
                              >
                                <X className="w-3 h-3 text-destructive" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  
                  {/* Labels Section */}
                  {card.labels && card.labels.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="18" height="18" x="3" y="3" rx="2" />
                          <path d="M7 7h.01" />
                          <path d="M17 7h.01" />
                          <path d="M7 17h.01" />
                          <path d="M17 17h.01" />
                        </svg>
                        Nhãn
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {card.labels.map((label, idx) => {
                          const { color, text } = parseLabel(label);
                          return (
                            <span
                              key={idx}
                              className="px-3 py-1.5 rounded-lg text-sm font-medium text-white"
                              style={{ backgroundColor: color }}
                            >
                              {text}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  
                  {/* Description */}
                  <div>
                    <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 7V4h16v3" />
                        <path d="M9 20h6" />
                        <path d="M12 4v16" />
                      </svg>
                      Mô tả
                    </h4>
                    {card.description ? (
                      <div className="bg-accent/20 rounded-lg p-4 text-foreground whitespace-pre-wrap text-sm">
                        {card.description}
                      </div>
                    ) : (
                      <button className="w-full text-left px-4 py-3 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm text-muted-foreground transition-colors">
                        Thêm mô tả chi tiết hơn...
                      </button>
                    )}
                  </div>

                  {/* Activity / Comments section */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                        Nhận xét và hoạt động
                      </h4>
                      <button className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-accent/50 transition-colors">
                        Hiện chi tiết
                      </button>
                    </div>

                    {/* Comment input */}
                    <div className="flex gap-3 mb-4">
                      <div className="w-8 h-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center overflow-hidden shrink-0">
                        {user?.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-semibold text-primary">{(user?.username?.[0] || 'U').toUpperCase()}</span>
                        )}
                      </div>
                      <input
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (card._id) handlePostComment(card._id); } }}
                        type="text"
                        placeholder="Viết bình luận..."
                        className="flex-1 px-4 py-2 bg-accent/20 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                      <Button
                        onClick={() => { if (card._id) handlePostComment(card._id); }}
                        className="ml-2 h-9 px-3"
                        disabled={postingComment || commentText.trim().length === 0}
                      >
                        Gửi
                      </Button>
                    </div>

                    {/* Comments list */}
                    {card.comments && card.comments.length > 0 && (
                      <div className="space-y-3 mb-4">
                        {card.comments.map((cm) => {
                          type _Author = { _id?: string; displayName?: string; username?: string; avatarUrl?: string } | string | undefined;
                          const author = cm.author as _Author;
                          const isAuthor = (() => {
                            if (!author) return false;
                            if (typeof author === 'string') return String(author) === String(user?._id);
                            return String(author._id) === String(user?._id);
                          })();

                          const displayName = typeof author === 'object' ? (author.displayName || author.username || 'Người dùng') : 'Người dùng';
                          const initial = typeof author === 'object' ? ((author.displayName || author.username || 'U')[0] || 'U').toUpperCase() : (typeof author === 'string' && author.length ? author[0].toUpperCase() : 'U');

                          return (
                            <div key={cm._id} className="flex gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center overflow-hidden shrink-0">
                                {author && typeof author === 'object' && author.avatarUrl ? (
                                  <img src={author.avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-xs font-semibold text-primary">{initial}</span>
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <span className="font-semibold text-foreground mr-2">{displayName}</span>
                                    <span className="text-xs text-muted-foreground">{timeAgo(cm.createdAt)}</span>
                                  </div>
                                  {isAuthor && (
                                    <button onClick={() => handleDeleteComment(card._id, cm._id)} className="text-xs text-destructive hover:underline">Xóa</button>
                                  )}
                                </div>
                                <div className="text-sm text-foreground mt-1 whitespace-pre-wrap">{cm.text}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Activity item */}
                    {card.createdBy && (
                      <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center overflow-hidden shrink-0">
                          {card.createdBy.avatarUrl ? (
                            <img
                              src={card.createdBy.avatarUrl}
                              alt={card.createdBy.displayName || card.createdBy.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-semibold text-primary">
                              {(card.createdBy.displayName || card.createdBy.username || '?')[0].toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm">
                            <span className="font-semibold text-foreground">
                              {card.createdBy.displayName || card.createdBy.username}
                            </span>
                            <span className="text-muted-foreground"> đã thêm thẻ này vào danh sách </span>
                            <span className="font-medium text-foreground">
                              {lists.find((l) => l._id === card.listId)?.title}
                            </span>
                          </p>
                          {card.createdAt && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(card.createdAt).toLocaleString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right column - Actions sidebar */}
                <div className="w-48 shrink-0 space-y-2">
                  <h5 className="text-xs font-semibold text-muted-foreground mb-3">THÊM VÀO THẺ</h5>
                  
                  {/* Members dropdown */}
                  <div className="relative">
                    <button 
                      className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2"
                      onClick={() => {
                        setSelectedCardForMember(String(card._id));
                        setShowMemberMenu(!showMemberMenu);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      Thành viên
                    </button>

                    {/* Member selection dropdown */}
                    {showMemberMenu && selectedCardForMember === String(card._id) && createPortal(
                      <div className="fixed inset-0 z-9999 flex items-center justify-center">
                        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowMemberMenu(false)} />
                        <div className="relative w-full max-w-md bg-card border border-border rounded-2xl shadow-glow p-6">
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-foreground">Thêm thành viên</h3>
                            <button
                              onClick={() => setShowMemberMenu(false)}
                              className="p-1 hover:bg-accent rounded-lg transition-colors"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>

                          {/* List of board members */}
                          <div className="space-y-2 max-h-96 overflow-y-auto">
                            {board?.members && Array.isArray(board.members) && board.members.length > 0 ? (
                              board.members.map((member, idx) => {
                                const memberObj = typeof member === 'object' ? member : null;
                                if (!memberObj || !memberObj._id) return null;
                                
                                const displayName = memberObj.displayName || memberObj.username || 'User';
                                const initial = displayName[0]?.toUpperCase() || 'U';
                                
                                const currentMembers = card.members || [];
                                const memberIds = currentMembers.map((m) => typeof m === 'string' ? m : m._id).filter(Boolean);
                                const isAlreadyMember = memberIds.includes(String(memberObj._id));

                                return (
                                  <button
                                    key={idx}
                                    onClick={() => {
                                      if (!isAlreadyMember) {
                                        handleAddMember(String(card._id), String(memberObj._id));
                                      }
                                    }}
                                    disabled={isAlreadyMember}
                                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                                      isAlreadyMember 
                                        ? 'bg-muted/50 cursor-not-allowed opacity-50' 
                                        : 'hover:bg-accent/50 cursor-pointer'
                                    }`}
                                  >
                                    <div 
                                      className="w-8 h-8 rounded-full border-2 border-primary/30 flex items-center justify-center text-white text-xs font-bold overflow-hidden shrink-0"
                                      style={{ background: 'linear-gradient(135deg, hsl(200, 100%, 65%), hsl(210, 100%, 75%))' }}
                                    >
                                      {memberObj.avatarUrl ? (
                                        <img 
                                          src={memberObj.avatarUrl} 
                                          alt={displayName} 
                                          className="w-full h-full object-cover" 
                                        />
                                      ) : (
                                        initial
                                      )}
                                    </div>
                                    <div className="flex-1 text-left">
                                      <p className="text-sm font-medium text-foreground">{displayName}</p>
                                      {memberObj.username && memberObj.username !== displayName && (
                                        <p className="text-xs text-muted-foreground">@{memberObj.username}</p>
                                      )}
                                    </div>
                                    {isAlreadyMember && (
                                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-online">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    )}
                                  </button>
                                );
                              })
                            ) : (
                              <p className="text-sm text-muted-foreground text-center py-4">
                                Không có thành viên nào trong bảng
                              </p>
                            )}
                          </div>
                        </div>
                      </div>,
                      document.body
                    )}
                  </div>

                  {/* Labels Button with Menu */}
                  <div className="relative">
                    <button 
                      className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2"
                      onClick={() => {
                        setSelectedCardForLabel(String(card._id));
                        setShowLabelMenu(!showLabelMenu);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="18" height="18" x="3" y="3" rx="2" />
                        <path d="M7 7h.01" />
                        <path d="M17 7h.01" />
                        <path d="M7 17h.01" />
                        <path d="M17 17h.01" />
                      </svg>
                      Nhãn
                    </button>

                    {/* Label Menu */}
                    {showLabelMenu && selectedCardForLabel === String(card._id) && createPortal(
                      <div className="fixed inset-0 z-9999 flex items-center justify-center">
                        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowLabelMenu(false)} />
                        <div className="relative w-full max-w-md glass-strong p-6 rounded-2xl shadow-glow border border-border">
                          <div className="flex items-center justify-between mb-5">
                            <h3 className="text-xl font-bold text-foreground">Quản lý nhãn</h3>
                            <Button variant="ghost" size="icon" onClick={() => setShowLabelMenu(false)} className="hover:bg-muted rounded-lg">
                              <X className="w-5 h-5" />
                            </Button>
                          </div>

                          {/* Current Labels */}
                          {card.labels && card.labels.length > 0 && (
                            <div className="mb-4">
                              <h4 className="text-sm font-semibold text-foreground mb-2">Nhãn hiện tại</h4>
                              <div className="flex flex-wrap gap-2">
                                {card.labels.map((label, idx) => {
                                  const { color, text } = parseLabel(label);
                                  return (
                                    <div
                                      key={idx}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg group"
                                      style={{ backgroundColor: color }}
                                    >
                                      <span className="text-sm font-medium text-white">{text}</span>
                                      <button
                                        onClick={() => handleRemoveLabel(String(card._id), label)}
                                        className="opacity-0 group-hover:opacity-100 hover:bg-black/20 rounded-full p-0.5 transition-all"
                                      >
                                        <X className="w-3 h-3 text-white" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Add New Label */}
                          <div className="space-y-3">
                            <h4 className="text-sm font-semibold text-foreground">Thêm nhãn mới</h4>
                            
                            {/* Color Picker */}
                            <div>
                              <label className="text-xs font-medium text-muted-foreground block mb-2">Chọn màu</label>
                              <div className="grid grid-cols-5 gap-2">
                                {labelColors.map((colorOption) => (
                                  <button
                                    key={colorOption.value}
                                    className={`w-full h-10 rounded-lg transition-all ${
                                      selectedLabelColor === colorOption.value
                                        ? 'ring-2 ring-primary ring-offset-2'
                                        : 'hover:scale-110'
                                    }`}
                                    style={{ backgroundColor: colorOption.value }}
                                    onClick={() => setSelectedLabelColor(colorOption.value)}
                                    title={colorOption.name}
                                  />
                                ))}
                              </div>
                            </div>

                            {/* Label Text Input */}
                            <div>
                              <label className="text-xs font-medium text-muted-foreground block mb-2">Tên nhãn</label>
                              <div className="flex gap-2">
                                <Input
                                  value={newLabelText}
                                  onChange={(e) => setNewLabelText(e.target.value)}
                                  placeholder="Ví dụ: Khẩn cấp, Đang làm..."
                                  className="glass border-border h-10 rounded-xl flex-1"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddLabel(String(card._id), newLabelText);
                                    }
                                  }}
                                />
                                <Button
                                  onClick={() => handleAddLabel(String(card._id), newLabelText)}
                                  className="bg-gradient-chat text-primary-foreground shadow-glow rounded-xl h-10 px-4"
                                >
                                  Thêm
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>,
                      document.body
                    )}
                  </div>

                  <button className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Ngày
                  </button>

                  <button className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 11 6 8 2.5 11.5" />
                      <path d="M13 5 16 8l3.5-3.5" />
                      <path d="m2 2 20 20" />
                      <path d="M7 9h.01" />
                      <path d="M17 13h.01" />
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                    </svg>
                    Việc cần làm
                  </button>

                  <div className="pt-4 border-t border-border/30">
                    <h5 className="text-xs font-semibold text-muted-foreground mb-3">THAO TÁC</h5>
                    
                    <button 
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                        card.completed 
                          ? 'bg-online/20 text-online hover:bg-online/30' 
                          : 'bg-accent/20 hover:bg-accent/30'
                      }`}
                      onClick={() => {
                        handleToggleComplete(String(card._id), card.completed || false);
                      }}
                    >
                      {card.completed ? (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect width="18" height="18" x="3" y="3" rx="2" />
                          </svg>
                          Bỏ hoàn thành
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          Đánh dấu hoàn thành
                        </>
                      )}
                    </button>

                    <button 
                      className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2"
                      onClick={() => {
                        setEditingCardId(String(card._id));
                        setEditCardTitle(card.title);
                        setEditCardDesc(card.description || '');
                        setShowEditCard(true);
                        setShowCardDetail(false);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                        <path d="m15 5 4 4" />
                      </svg>
                      Chỉnh sửa
                    </button>

                    <button 
                      className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-accent/30 rounded-lg text-sm transition-colors flex items-center gap-2"
                      onClick={() => {
                        toast.info('Chức năng sao chép thẻ chưa được triển khai.');
                        setShowCardDetail(false);
            
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                      </svg>
                      Sao chép
                    </button>

                    <button 
                      className="w-full text-left px-3 py-2 bg-accent/20 hover:bg-destructive/20 rounded-lg text-sm transition-colors flex items-center gap-2 text-destructive"
                      onClick={() => {
                        setShowCardDetail(false);
                        setDeleteCardId(String(card._id));
                        setShowDeleteConfirm(true);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      </svg>
                      Xóa
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* Edit Card Modal */}
      {showEditCard && editingCardId && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowEditCard(false)} />
          <form onSubmit={handleEditCardSubmit} className="relative w-full max-w-md glass-strong p-6 rounded-2xl shadow-glow border border-border animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-chat flex items-center justify-center">
                  <Plus className="w-4 h-4 text-primary-foreground" />
                </div>
                Chỉnh sửa thẻ
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setShowEditCard(false)} className="hover:bg-muted rounded-lg" type="button">
                <X className="w-5 h-5" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-foreground block mb-2">Tiêu đề thẻ</label>
                <Input value={editCardTitle} onChange={(e) => setEditCardTitle(e.target.value)} placeholder="Tiêu đề" className="glass border-border h-11 rounded-xl" autoFocus />
              </div>
              <div>
                <label className="text-sm font-semibold text-foreground block mb-2">Mô tả</label>
                <textarea value={editCardDesc} onChange={(e) => setEditCardDesc(e.target.value)} placeholder="Mô tả (tuỳ chọn)" className="w-full min-h-24 p-3 glass border-border rounded-xl" />
              </div>
            </div>

            <div className="mt-6 flex justify-between items-center">
              <div>
                <Button 
                  variant="destructive" 
                  onClick={() => {
                    setDeleteCardId(editingCardId);
                    setShowDeleteConfirm(true);
                  }} 
                  type="button"
                >
                  Xóa
                </Button>
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setShowEditCard(false)} type="button" className="hover:bg-muted rounded-xl px-5">Hủy</Button>
                <Button type="submit" className="bg-gradient-chat text-primary-foreground shadow-glow px-6 rounded-xl">Lưu</Button>
              </div>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && deleteCardId && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="bg-glass-strong border border-border/40 rounded-2xl shadow-glow p-6 w-full max-w-md">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-destructive"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">Xác nhận xóa thẻ</h3>
                <p className="text-muted-foreground">Bạn có chắc muốn xóa thẻ này không? Hành động này không thể hoàn tác.</p>
              </div>
              <div className="flex gap-3 w-full pt-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteCardId(null);
                  }}
                  className="flex-1 rounded-xl"
                >
                  Hủy
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteCard}
                  className="flex-1 rounded-xl"
                >
                  Xóa
                </Button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Delete List Confirmation Modal */}
      {showDeleteListConfirm && deleteListId && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="bg-glass-strong border border-border/40 rounded-2xl shadow-glow p-6 w-full max-w-md">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-destructive"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">Xác nhận xóa danh sách</h3>
                <p className="text-muted-foreground">Bạn có chắc muốn xóa danh sách này không? Tất cả các thẻ trong danh sách cũng sẽ bị xóa. Hành động này không thể hoàn tác.</p>
              </div>
              <div className="flex gap-3 w-full pt-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowDeleteListConfirm(false);
                    setDeleteListId(null);
                  }}
                  className="flex-1 rounded-xl"
                >
                  Hủy
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteList}
                  className="flex-1 rounded-xl"
                >
                  Xóa
                </Button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: hsl(var(--muted-foreground) / 0.2);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: hsl(var(--muted-foreground) / 0.4);
        }
      `}</style>
    </div>
  );
};

export default BoardPage;