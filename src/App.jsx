import React, { useState, useEffect, useMemo } from 'react';
import Navbar from './components/Navbar';
import TabBar from './components/TabBar';
import NotificationModal from './components/NotificationModal';
import NudgeModal from './components/NudgeModal';
import QrModal from './components/QrModal';
import ProfileModal from './components/ProfileModal';

import DashboardView from './views/DashboardView';
import ChoresView from './views/ChoresView';
import BillsView from './views/BillsView';
import CalendarView from './views/CalendarView';
import DirectoryView from './views/DirectoryView';
import MessagesView from './views/MessagesView';

import {
  sendBrowserNotification,
  markNotificationDelivered,
  getStoredDeletedNotifs,
  saveStoredDeletedNotif,
  isNotificationForUser
} from './data/storage';
import { sampleFlat } from './data/sampleData';

const DEMO_USER = 'kabir';

export default function App() {
  const [data, setData] = useState(sampleFlat);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [prevTab, setPrevTab] = useState('dashboard');

  const handleTabChange = (newTab) => {
    if (newTab !== activeTab) {
      setPrevTab(activeTab);
      setActiveTab(newTab);
    }
  };

  // On the website, the page around the phone chooses the screen
  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== window.parent || !e.data?.roomieTab) return;
      setPrevTab('dashboard');
      setActiveTab(e.data.roomieTab);
      window.scrollTo(0, 0);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Per-User Theme State (Light / Dark - each flatmate has independent preference)
  const [theme, setTheme] = useState('light');

  const currentUser = data.members.find((m) => m.id === DEMO_USER);

  const handleToggleTheme = (newTheme) => {
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isNudgeOpen, setIsNudgeOpen] = useState(false);
  const [qrRecipient, setQrRecipient] = useState(null);
  const [isChatTyping, setIsChatTyping] = useState(false);

  // Update Profile Details
  const handleUpdateProfile = ({ userId, ...fields }) => {
    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === userId ? { ...m, ...fields, updatedAt: Date.now() } : m
      )
    }));
  };

  // Update Member UPI ID
  const handleUpdateMemberUpi = (memberId, upiId) => handleUpdateProfile({ userId: memberId, upiId });

  // Mark Chore Cleaned
  const handleMarkChoreCleaned = async (areaId, memberId, notes = '') => {
    const area = data.areas.find((a) => a.id === areaId);
    if (!area) return;
    const order = area.rotationOrder;
    const currentIndex = order.indexOf(area.currentTurn);
    const nextTurnId = order[(currentIndex + 1) % order.length];
    const afterNextTurnId = order[(currentIndex + 2) % order.length];

    const newLog = {
      id: `chore-${Date.now()}`,
      areaId: area.id,
      areaName: area.name,
      cleanedBy: memberId,
      cleanedByName: currentUser?.name || memberId,
      date: new Date().toISOString(),
      notes: notes || 'Cleaning completed'
    };

    const newMsg = {
      id: `msg-${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      category: 'chores',
      text: `${currentUser?.name} completed cleaning ${area.name}! Next turn is passed to ${nextTurnId}.`,
      timestamp: new Date().toISOString(),
      reactions: { sparkle: 1 }
    };

    setData((prev) => ({
      ...prev,
      areas: prev.areas.map((a) =>
        a.id === areaId
          ? { ...a, lastCleaned: new Date().toISOString(), currentTurn: nextTurnId, nextTurn: afterNextTurnId }
          : a
      ),
      choreHistory: [newLog, ...(prev.choreHistory || [])],
      messages: [...(prev.messages || []), newMsg]
    }));

    sendBrowserNotification('Chore Cleaned', {
      body: `${currentUser?.name} cleaned ${notes || 'the flat'}.`
    });
  };

  // Swap Chore Turn
  const handleSwapTurn = async (areaId, newMemberId) => {
    setData((prev) => ({
      ...prev,
      areas: prev.areas.map((a) => (a.id === areaId ? { ...a, currentTurn: newMemberId } : a))
    }));
  };

  // Mark Bill Paid
  const handleMarkBillPaid = async (billId, memberId, amount) => {
    const bill = data.bills.find((b) => b.id === billId);
    const newMsg = {
      id: `msg-${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      category: 'bills',
      text: `${currentUser?.name} paid ₹${amount} for ${bill?.title || 'Bill'}.`,
      timestamp: new Date().toISOString(),
      reactions: { paid: 1 }
    };

    setData((prev) => ({
      ...prev,
      bills: (prev.bills || []).map((b) =>
        b.id === billId
          ? {
              ...b,
              updatedAt: Date.now(),
              payments: {
                ...b.payments,
                [memberId]: {
                  paid: true,
                  amount,
                  date: new Date().toISOString(),
                  utr: `UTR${Math.floor(100000 + Math.random() * 900000)}`
                }
              }
            }
          : b
      ),
      messages: [...(prev.messages || []), newMsg]
    }));

    sendBrowserNotification('Payment Recorded', {
      body: `${currentUser?.name} paid their share.`
    });
  };

  // Add New Bill
  const handleAddNewBill = (newBill) => {
    const billWithMeta = {
      ...newBill,
      updatedAt: Date.now()
    };
    setData((prev) => ({
      ...prev,
      bills: [billWithMeta, ...(prev.bills || []).filter((b) => b.id !== newBill.id)]
    }));
  };

  // Update Custom Electricity Shares
  const handleUpdateCustomShares = async (billId, shares) => {
    setData((prev) => ({
      ...prev,
      bills: (prev.bills || []).map((b) =>
        b.id === billId
          ? {
              ...b,
              shares: { ...b.shares, ...shares },
              totalAmount: Object.values(shares).reduce((x, y) => x + (Number(y) || 0), 0),
              updatedAt: Date.now()
            }
          : b
      )
    }));
  };

  // Delete Bill (creator or admin)
  const handleDeleteBill = async (billId) => {
    setData((prev) => ({
      ...prev,
      bills: (prev.bills || []).filter((b) => b.id !== billId),
      deletedBillIds: Array.from(new Set([...(prev.deletedBillIds || []), billId]))
    }));
    return true;
  };

  // Update Bill (creator or admin)
  const handleUpdateBill = async (payload) => {
    setData((prev) => ({
      ...prev,
      bills: (prev.bills || []).map((b) => {
        if (b.id !== payload.billId) return b;

        const newTotal = parseFloat(payload.totalAmount) || b.totalAmount;
        let newShares = { ...b.shares };

        // Recalculate equal shares if not custom split
        if (!b.isCustomSplit && newTotal !== b.totalAmount) {
          const each = Math.round(newTotal / (prev.members?.length || 5));
          Object.keys(newShares).forEach((k) => {
            newShares[k] = each;
          });
        } else if (payload.shares) {
          newShares = { ...payload.shares };
        }

        const newPayments = { ...b.payments };
        Object.keys(newPayments).forEach((mId) => {
          if (!newPayments[mId]?.paid) {
            newPayments[mId] = {
              ...newPayments[mId],
              amount: newShares[mId] || Math.round(newTotal / (prev.members?.length || 5))
            };
          }
        });

        return {
          ...b,
          title: payload.title !== undefined ? payload.title : b.title,
          totalAmount: newTotal,
          dueDate: payload.dueDate || b.dueDate,
          remarks: payload.remarks !== undefined ? payload.remarks : b.remarks,
          shares: newShares,
          payments: newPayments,
          updatedAt: Date.now()
        };
      })
    }));
    return true;
  };

  // Send Chat Message
  const handleSendMessage = async (msg) => {
    const msgObj = {
      id: `msg-${Date.now()}`,
      senderId: msg.senderId || currentUser.id,
      senderName: msg.senderName || currentUser.name,
      category: msg.category || 'general',
      text: msg.text,
      timestamp: new Date().toISOString(),
      reactions: {},
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {})
    };

    setData((prev) => ({
      ...prev,
      messages: [...(prev.messages || []), msgObj]
    }));
  };

  // React to Message with Custom Vector Tapback
  const handleReactMessage = async (msgId, reactionType) => {
    if (!currentUser) return;
    setData((prev) => ({
      ...prev,
      messages: (prev.messages || []).map((m) => {
        if (m.id === msgId) {
          const reactions = { ...(m.reactions || {}) };
          const userReactions = { ...(m.userReactions || {}) };
          const prevReact = userReactions[currentUser.id];

          if (prevReact === reactionType) {
            delete userReactions[currentUser.id];
            reactions[reactionType] = Math.max(0, (reactions[reactionType] || 1) - 1);
            if (reactions[reactionType] === 0) delete reactions[reactionType];
          } else {
            if (prevReact && reactions[prevReact]) {
              reactions[prevReact] = Math.max(0, reactions[prevReact] - 1);
              if (reactions[prevReact] === 0) delete reactions[prevReact];
            }
            userReactions[currentUser.id] = reactionType;
            reactions[reactionType] = (reactions[reactionType] || 0) + 1;
          }

          return {
            ...m,
            reactions,
            userReactions,
            updatedAt: Date.now()
          };
        }
        return m;
      })
    }));
  };

  // Send Interactive Poll
  const handleSendPoll = async (question, options) => {
    const pollMessage = {
      id: `poll-${Date.now()}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      category: 'general',
      type: 'poll',
      text: `Poll: ${question}`,
      poll: {
        question,
        options: options.map((opt, idx) => ({
          id: `opt-${idx}-${Date.now()}`,
          text: opt,
          votes: []
        }))
      },
      timestamp: new Date().toISOString(),
      updatedAt: Date.now(),
      reactions: {}
    };

    setData((prev) => ({
      ...prev,
      messages: [...(prev.messages || []), pollMessage]
    }));
  };

  // Vote on Interactive Poll (Toggle vote on/off with latest timestamp)
  const handleVotePoll = async (msgId, optionId) => {
    if (!currentUser) return;
    const now = Date.now();

    setData((prev) => ({
      ...prev,
      messages: (prev.messages || []).map((m) => {
        if (m.id === msgId && m.poll) {
          const targetOpt = m.poll.options.find((opt) => opt.id === optionId);
          const wasAlreadyVoted = (targetOpt?.votes || []).includes(currentUser.id);

          const updatedOptions = m.poll.options.map((opt) => {
            const filteredVotes = (opt.votes || []).filter((uid) => uid !== currentUser.id);
            if (opt.id === optionId && !wasAlreadyVoted) {
              return { ...opt, votes: [...filteredVotes, currentUser.id] };
            }
            return { ...opt, votes: filteredVotes };
          });
          return { ...m, updatedAt: now, poll: { ...m.poll, options: updatedOptions } };
        }
        return m;
      })
    }));
  };

  // User's personalized notifications (filtered strictly for currentUser, minus any deleted notifications)
  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    const userDeleted = getStoredDeletedNotifs(currentUser.id);
    return (data.notifications || []).filter((n) => {
      if (userDeleted.has(n.id)) return false;
      return isNotificationForUser(n, currentUser);
    });
  }, [data.notifications, currentUser]);

  // Send Nudge Broadcast or 1-to-1 Direct Nudge
  const handleSendNudge = async (payload) => {
    const textContent = payload.text || payload.message || '';
    const recipient = payload.recipientName || 'everyone';
    const isToAll =
      payload.isAll ||
      !payload.recipientIds ||
      payload.recipientIds.includes('all') ||
      recipient === 'All Flatmates';

    // Only post to group chat if it is a general broadcast to ALL flatmates!
    // Individual nudges should NOT appear on group chat.
    const nudgeMsg = isToAll
      ? {
          id: `msg-${Date.now()}`,
          senderId: currentUser.id,
          senderName: currentUser.name,
          category: payload.category || 'urgent',
          text: `📢 Announcement for ${recipient}: ${textContent}`,
          timestamp: new Date().toISOString(),
          reactions: { fire: 1 },
          isBroadcast: true
        }
      : null;

    const notifId = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
    const newNotif = {
      id: notifId,
      title: isToAll
        ? `📢 Broadcast from ${currentUser?.name || 'Flatmate'}`
        : `Nudge from ${currentUser?.name || 'Flatmate'}`,
      body: textContent,
      message: textContent,
      time: 'Just now',
      type: 'broadcast',
      senderId: currentUser?.id,
      senderName: currentUser?.name,
      recipientIds: isToAll ? ['all'] : payload.recipientIds,
      recipientName: payload.recipientName,
      timestamp: new Date().toISOString(),
      unread: true
    };

    // Mark as delivered on this sender device so sender never gets an alert for their own nudge
    markNotificationDelivered(notifId);

    setData((prev) => ({
      ...prev,
      messages: nudgeMsg ? [...(prev.messages || []), nudgeMsg] : (prev.messages || []),
      notifications: [
        newNotif,
        ...(prev.notifications || [])
      ]
    }));
  };

  const handleMarkAllNotificationsRead = async () => {
    const myIds = new Set(userNotifications.map((n) => n.id));
    setData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        myIds.has(n.id) ? { ...n, unread: false } : n
      )
    }));
  };

  const handleClearNotifications = async () => {
    const idsToClear = userNotifications.map((n) => n.id);
    idsToClear.forEach((id) => saveStoredDeletedNotif(currentUser?.id, id));

    setData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).filter((n) => !idsToClear.includes(n.id)),
      deletedNotificationIds: [
        ...new Set([...(prev.deletedNotificationIds || []), ...idsToClear])
      ]
    }));
  };

  const handleDeleteNotification = async (notificationId) => {
    saveStoredDeletedNotif(currentUser?.id, notificationId);

    setData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).filter((n) => n.id !== notificationId),
      deletedNotificationIds: [
        ...new Set([...(prev.deletedNotificationIds || []), notificationId])
      ]
    }));
  };

  const handleMarkNotificationRead = async (notificationId) => {
    setData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        n.id === notificationId ? { ...n, unread: false } : n
      )
    }));
  };

  const pendingChoresForMe = data.areas.filter(
    (a) => a.currentTurn === currentUser?.id
  ).length;

  const pendingBillsForMe = data.bills.filter(
    (b) => !b.payments?.[currentUser?.id]?.paid
  ).length;

  return (
    <div
      className="app-container"
      style={activeTab === 'messages' ? { paddingBottom: 0, height: '100dvh', overflow: 'hidden' } : {}}
    >
      {/* Top Navbar (Hidden when inside Chat) */}
      {activeTab !== 'messages' && (
        <Navbar
          currentUser={currentUser}
          notifications={userNotifications}
          onOpenNotifications={() => setIsNotifOpen(true)}
          onOpenNudgeModal={() => setIsNudgeOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
        />
      )}

      {activeTab !== 'messages' && (
        <p style={{ margin: '8px 16px 0', textAlign: 'center', fontSize: '12.5px', color: 'var(--ios-text-secondary)' }}>
          Demo: everyone here is made up. Reload to reset.
        </p>
      )}

      {/* Main Tab Screen */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: activeTab === 'messages' ? 'hidden' : 'visible' }}>
        {activeTab === 'dashboard' && (
          <DashboardView
            currentUser={currentUser}
            flat={data.flat}
            members={data.members}
            areas={data.areas}
            bills={data.bills}
            choreHistory={data.choreHistory}
            messages={data.messages}
            notifications={userNotifications}
            onNavigateTab={(tab) => handleTabChange(tab)}
            onOpenNudgeModal={() => setIsNudgeOpen(true)}
            onOpenQrModal={(rec) => setQrRecipient(rec)}
            onMarkChoreCleaned={handleMarkChoreCleaned}
            onMarkBillPaid={handleMarkBillPaid}
          />
        )}

        {activeTab === 'chores' && (
          <ChoresView
            currentUser={currentUser}
            members={data.members}
            areas={data.areas}
            choreHistory={data.choreHistory}
            onMarkChoreCleaned={handleMarkChoreCleaned}
            onSwapTurn={handleSwapTurn}
          />
        )}

        {activeTab === 'bills' && (
          <BillsView
            currentUser={currentUser}
            members={data.members}
            bills={data.bills}
            onMarkBillPaid={handleMarkBillPaid}
            onOpenQrModal={(rec) => setQrRecipient(rec)}
            onOpenNudgeModal={() => setIsNudgeOpen(true)}
            onAddNewBill={handleAddNewBill}
            onUpdateCustomShares={handleUpdateCustomShares}
            onDeleteBill={handleDeleteBill}
            onUpdateBill={handleUpdateBill}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            bills={data.bills}
            choreHistory={data.choreHistory}
            members={data.members}
          />
        )}

        {activeTab === 'directory' && (
          <DirectoryView
            members={data.members}
            owner={data.owner}
            flat={data.flat}
            onOpenQrModal={(rec) => setQrRecipient(rec)}
            onUpdateMemberUpi={handleUpdateMemberUpi}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            currentUser={currentUser}
            members={data.members}
            messages={data.messages}
            onSendMessage={handleSendMessage}
            onReactMessage={handleReactMessage}
            onSendPoll={handleSendPoll}
            onVotePoll={handleVotePoll}
            onBack={() => setActiveTab(prevTab !== 'messages' ? prevTab : 'dashboard')}
          />
        )}
      </main>

      {/* Apple Floating Island Tab Bar (Hidden in Chat Mode or when Typing) */}
      <TabBar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setIsChatTyping(false);
          handleTabChange(tab);
        }}
        pendingChoresCount={pendingChoresForMe}
        pendingBillsCount={pendingBillsForMe}
        unreadMessagesCount={0}
        hidden={activeTab === 'messages' || isChatTyping}
      />

      {/* Profile & Settings Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        currentUser={currentUser}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onUpdateProfile={handleUpdateProfile}
        onLogout={() => window.location.reload()}
      />

      {/* Notification Center */}
      <NotificationModal
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={userNotifications}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onClearNotifications={handleClearNotifications}
        onDeleteNotification={handleDeleteNotification}
        onMarkNotificationRead={handleMarkNotificationRead}
      />

      {/* Broadcast Reminder Modal */}
      <NudgeModal
        isOpen={isNudgeOpen}
        onClose={() => setIsNudgeOpen(false)}
        members={data.members}
        currentUser={currentUser}
        onSendNudge={handleSendNudge}
      />

      {/* Dynamic Payment QR Modal */}
      <QrModal
        isOpen={!!qrRecipient}
        onClose={() => setQrRecipient(null)}
        recipient={qrRecipient}
        currentUser={currentUser}
        onMarkBillPaid={handleMarkBillPaid}
        onUpdateMemberUpi={handleUpdateMemberUpi}
      />
    </div>
  );
}
