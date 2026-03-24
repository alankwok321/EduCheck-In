import React, { useState, useEffect, useRef, useCallback, Component } from 'react';
import { 
  MapPin, QrCode, User, CheckCircle, XCircle, 
  RefreshCw, LogOut, Users, Camera, ShieldAlert, 
  History, Plus, ChevronRight, Navigation, Lock, Edit,
  Trash2, ArrowLeft, Settings, Save
} from 'lucide-react';
import { 
  onAuthStateChanged,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, signOut, GoogleAuthProvider, signInWithPopup
} from 'firebase/auth';
import { 
  collection, doc, setDoc, addDoc, updateDoc, onSnapshot, 
  query, where, orderBy, limit, getDoc, getDocs, getDocFromServer,
  deleteDoc, writeBatch
} from 'firebase/firestore';
import { auth, db } from './firebase';

// --- Utility Functions ---
const getDistanceInMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371e3; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round(R * c);
};

const formatDate = (timestamp: number) => {
  return new Date(timestamp).toLocaleString('zh-HK', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

const t = {
  appName: "簽到系統",
  teacherPortal: "教師端",
  adminPortal: "管理員端",
  studentPortal: "學生端",
  signOut: "登出",
  loadingUsers: "正在載入用戶...",
  userManagement: "用戶管理",
  manageRoles: "管理所有用戶的角色和個人資料",
  user: "用戶",
  role: "角色",
  actions: "操作",
  editUser: "編輯用戶",
  editUserProfile: "編輯用戶資料",
  fullName: "全名",
  enterUserName: "輸入用戶姓名",
  emailAddress: "電子郵件地址",
  enterUserEmail: "輸入用戶電子郵件",
  userRole: "用戶角色",
  student: "學生",
  teacher: "教師",
  admin: "管理員",
  cannotChangeOwnRole: "您不能更改自己的角色。",
  cancel: "取消",
  saveChanges: "儲存更改",
  activeSession: "進行中課程",
  pastReports: "歷史報告",
  startAttendance: "開始點名",
  generateQRDescription: "根據您目前的位置生成新的二維碼。學生必須在 50 米範圍內才能簽到。",
  gettingLocation: "正在獲取位置...",
  generateNewQR: "生成新二維碼",
  scanToAttend: "掃描簽到",
  code: "代碼",
  geoFenced: "地理圍欄：50米半徑",
  totalAttendees: "總出席人數",
  endSessionEarly: "提早結束課程",
  liveAttendance: "即時點名情況",
  present: "已出席",
  waitingForScans: "等待掃描...",
  outOfRange: "超出範圍",
  pastSessions: "歷史課程",
  noPastSessions: "找不到歷史課程。",
  attendees: "出席者",
  scanClassQR: "掃描課程二維碼",
  verifyingLocation: "正在驗證位置和出席情況...",
  cancelCamera: "取消相機",
  openCamera: "開啟相機掃描",
  orEnterManually: "或手動輸入",
  submit: "提交",
  attendanceRecorded: "點名已記錄",
  verificationFailed: "驗證失敗",
  backToScanner: "返回掃描器",
  welcomeToGeoTrack: "歡迎使用 簽到系統",
  signInWithGoogleDescription: "使用您的 Google 帳戶登入以繼續",
  signInWithGoogle: "使用 Google 登入",
  termsDescription: "登入即表示您同意我們的服務條款和隱私政策。",
  applicationError: "應用程式錯誤",
  somethingWentWrong: "發生了一些錯誤。",
  permissionDenied: "您沒有執行此操作的權限。",
  reloadApp: "重新載入應用程式",
  invalidCode: "無效或已過期的課程代碼。",
  attendanceSuccess: "點名記錄成功！",
  tooFar: (dist: number, radius: number) => `您離教室太遠了（距離 ${dist} 米）。最大允許距離為 ${radius} 米。`,
  gpsError: "無法存取 GPS 位置。請確保已啟用位置權限。",
  geoNotSupported: "您的瀏覽器不支援地理定位",
  locAccessError: "無法獲取您的位置。請允許位置存取。",
  delete: "刪除",
  confirmDelete: "確定要刪除此課程嗎？",
  confirmDeleteDescription: "這將會移除所有相關的點名記錄。此操作無法復原。",
  deleting: "正在刪除...",
  viewAttendance: "查看點名",
  backToSessions: "返回課程列表",
  noAttendees: "此課程沒有點名記錄。",
  deleteSuccess: "課程已成功刪除。",
  deleteUser: "刪除用戶",
  confirmDeleteUser: "確定要刪除此用戶嗎？",
  confirmDeleteUserDescription: "這將會移除該用戶的所有資料。此操作無法復原。",
  confirm: "確定",
  edit: "編輯",
  save: "儲存",
  classCode: "課程代碼",
  customCodePlaceholder: "自定義代碼 (選填)",
  sessionDuration: "課程時長",
  minutes: "分鐘",
  noLimit: "無限制",
  endTime: "結束時間",
  sessionExpired: "課程已結束",
  codeInUse: "此代碼已被使用，請更換。",
  duration30: "30 分鐘",
  duration60: "60 分鐘",
  duration90: "90 分鐘",
  duration120: "120 分鐘",
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Error Boundary ---
// --- Simple Error Display ---
function ErrorDisplay({ error }: { error: any }) {
  let message = t.somethingWentWrong;
  try {
    const parsed = JSON.parse(error.message);
    if (parsed.error && parsed.error.includes("insufficient permissions")) {
      message = t.permissionDenied;
    }
  } catch (e) {
    // Not a JSON error
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-red-50 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
        <ShieldAlert className="w-16 h-16 text-red-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">{t.applicationError}</h2>
        <p className="text-slate-600 mb-6">{message}</p>
        <button 
          onClick={() => window.location.reload()}
          className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-colors"
        >
          {t.reloadApp}
        </button>
      </div>
    </div>
  );
}

function ConfirmModal({ title, description, onConfirm, onCancel, confirmText, cancelText, isDestructive = false }: { 
  title: string, 
  description: string, 
  onConfirm: () => void, 
  onCancel: () => void, 
  confirmText: string, 
  cancelText: string,
  isDestructive?: boolean
}) {
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-6 text-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isDestructive ? 'bg-red-100 text-red-600' : 'bg-indigo-100 text-indigo-600'}`}>
            {isDestructive ? <Trash2 className="w-8 h-8" /> : <CheckCircle className="w-8 h-8" />}
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
          <p className="text-slate-500 text-sm mb-8">{description}</p>
          
          <div className="flex gap-3">
            <button 
              onClick={onCancel}
              className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              {cancelText}
            </button>
            <button 
              onClick={onConfirm}
              className={`flex-1 px-4 py-3 rounded-xl font-bold text-white shadow-lg transition-all ${isDestructive ? 'bg-red-600 hover:bg-red-700 shadow-red-200' : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'}`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const ADMIN_EMAIL = "alankwok321@gmail.com";

// --- Main App Component ---
function AppContent() {
  const [role, setRole] = useState<'teacher' | 'student' | 'admin' | null>(null);
  const [adminView, setAdminView] = useState<'admin' | 'teacher'>('admin');
  const [user, setUser] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [sessions, setSessions] = useState<any[]>([]);
  const [attendances, setAttendances] = useState<any[]>([]);
  const [qrLibLoaded, setQrLibLoaded] = useState(false);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const userDoc = await getDoc(doc(db, 'users', u.uid));
          if (userDoc.exists()) {
            const currentRole = userDoc.data().role;
            if (u.email === ADMIN_EMAIL && currentRole !== 'admin') {
              // Upgrade to admin if email matches
              await updateDoc(doc(db, 'users', u.uid), { role: 'admin' });
              setRole('admin');
            } else {
              setRole(currentRole);
            }
          } else {
            // Auto-assign role for the first time
            const newRole = u.email === ADMIN_EMAIL ? 'admin' : 'student';
            const userData = {
              name: u.displayName || u.email,
              email: u.email,
              role: newRole as any
            };
            await setDoc(doc(db, 'users', u.uid), userData);
            setRole(newRole);
          }
        } catch (e) {
          console.error("Error fetching user role:", e);
        }
      }
      setAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    const sessionsRef = collection(db, 'sessions');
    const unsubSessions = onSnapshot(sessionsRef, (snapshot) => {
      setSessions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => setError(err));

    const attendancesRef = collection(db, 'attendances');
    const unsubAttendances = onSnapshot(attendancesRef, (snapshot) => {
      setAttendances(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => setError(err));

    return () => {
      unsubSessions();
      unsubAttendances();
    };
  }, [user]);

  useEffect(() => {
    if (!document.getElementById('html5-qrcode-script')) {
      const script = document.createElement('script');
      script.id = 'html5-qrcode-script';
      script.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      script.async = true;
      script.onload = () => setQrLibLoaded(true);
      document.body.appendChild(script);
    } else {
      setQrLibLoaded(true);
    }
  }, []);

  if (error) {
    return <ErrorDisplay error={error} />;
  }

  if (authChecking) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" /></div>;
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!role) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-md ${role === 'teacher' || (role === 'admin' && adminView === 'teacher') ? 'bg-indigo-600' : role === 'admin' ? 'bg-slate-800' : 'bg-emerald-600'}`}>
              <MapPin className="text-white w-5 h-5" />
            </div>
            <span className="font-bold text-lg hidden sm:block">
              {t.appName} <span className="text-slate-400 font-normal">| {role === 'teacher' || (role === 'admin' && adminView === 'teacher') ? t.teacherPortal : role === 'admin' ? t.adminPortal : t.studentPortal}</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            {role === 'admin' && (
              <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                <button 
                  onClick={() => setAdminView('admin')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${adminView === 'admin' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {t.admin}
                </button>
                <button 
                  onClick={() => setAdminView('teacher')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${adminView === 'teacher' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {t.teacher}
                </button>
              </div>
            )}
            <button 
              onClick={async () => {
                await signOut(auth);
                setRole(null);
              }}
              className="flex items-center gap-2 text-sm text-red-500 hover:text-red-700 transition-colors font-medium"
            >
              <LogOut className="w-4 h-4" /> {t.signOut}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 sm:p-6 pb-24">
        {role === 'teacher' || (role === 'admin' && adminView === 'teacher') ? (
          <TeacherPortal sessions={sessions} attendances={attendances} user={user} role={role} />
        ) : role === 'admin' ? (
          <AdminPortal user={user} />
        ) : (
          <StudentPortal sessions={sessions} user={user} />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return <AppContent />;
}

// --- Components ---

function AdminPortal({ user }: { user: any }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      console.error("Error fetching users:", err);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleUpdateUser = async (userId: string, data: any) => {
    setUpdating(userId);
    try {
      await updateDoc(doc(db, 'users', userId), data);
      setEditingUser(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    } finally {
      setUpdating(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    setUpdating(userId);
    try {
      await deleteDoc(doc(db, 'users', userId));
      setConfirmDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
    } finally {
      setUpdating(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
        <p className="text-slate-500">{t.loadingUsers}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-slate-800 p-2 rounded-lg">
            <Lock className="text-white w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{t.userManagement}</h2>
            <p className="text-sm text-slate-500">{t.manageRoles}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="pb-4 font-semibold text-slate-600">{t.user}</th>
                <th className="pb-4 font-semibold text-slate-600">{t.role}</th>
                <th className="pb-4 font-semibold text-slate-600 text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-4">
                    <div className="font-medium text-slate-800">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      u.role === 'admin' ? 'bg-slate-800 text-white' :
                      u.role === 'teacher' ? 'bg-indigo-100 text-indigo-700' :
                      'bg-emerald-100 text-emerald-700'
                    }`}>
                      {u.role === 'admin' ? t.admin : u.role === 'teacher' ? t.teacher : t.student}
                    </span>
                  </td>
                  <td className="py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => setEditingUser(u)}
                        disabled={updating === u.id}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all disabled:opacity-50"
                        title={t.editUser}
                      >
                        {updating === u.id ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <Edit className="w-5 h-5" />
                        )}
                      </button>
                      <button 
                        onClick={() => setConfirmDeleteId(u.id)}
                        disabled={updating === u.id || u.id === user.uid}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all disabled:opacity-30"
                        title={t.deleteUser}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editingUser && (
        <EditUserModal 
          user={editingUser} 
          onClose={() => setEditingUser(null)} 
          onSave={(data) => handleUpdateUser(editingUser.id, data)}
          isSelf={editingUser.id === user.uid}
        />
      )}

      {confirmDeleteId && (
        <ConfirmModal 
          title={t.confirmDeleteUser}
          description={t.confirmDeleteUserDescription}
          onConfirm={() => handleDeleteUser(confirmDeleteId)}
          onCancel={() => setConfirmDeleteId(null)}
          confirmText={t.delete}
          cancelText={t.cancel}
          isDestructive={true}
        />
      )}
    </div>
  );
}

function EditUserModal({ user, onClose, onSave, isSelf }: { user: any, onClose: () => void, onSave: (data: any) => void, isSelf: boolean }) {
  const [formData, setFormData] = useState({
    name: user.name || '',
    email: user.email || '',
    role: user.role || 'student'
  });

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-slate-800 p-6 text-white flex items-center justify-between">
          <h3 className="text-xl font-bold">{t.editUserProfile}</h3>
          <button onClick={onClose} className="hover:bg-white/10 p-1 rounded-lg transition-colors">
            <XCircle className="w-6 h-6" />
          </button>
        </div>
        
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t.fullName}</label>
            <input 
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              placeholder={t.enterUserName}
            />
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t.emailAddress}</label>
            <input 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              placeholder={t.enterUserEmail}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t.userRole}</label>
            <select 
              value={formData.role}
              disabled={isSelf}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:opacity-50"
            >
              <option value="student">{t.student}</option>
              <option value="teacher">{t.teacher}</option>
              <option value="admin">{t.admin}</option>
            </select>
            {isSelf && <p className="text-xs text-amber-600 mt-1">{t.cannotChangeOwnRole}</p>}
          </div>

          <div className="pt-4 flex gap-3">
            <button 
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              {t.cancel}
            </button>
            <button 
              onClick={() => onSave(formData)}
              className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all"
            >
              {t.saveChanges}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Countdown({ targetTime }: { targetTime: number }) {
  const [timeLeft, setTimeLeft] = useState(Math.max(0, targetTime - Date.now()));

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, targetTime - Date.now());
      setTimeLeft(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [targetTime]);

  if (timeLeft <= 0) return <span className="text-red-500 ml-1">({t.sessionExpired})</span>;

  const minutes = Math.floor(timeLeft / 60000);
  const seconds = Math.floor((timeLeft % 60000) / 1000);

  return (
    <span className="ml-1 text-slate-400">
      ({minutes}:{seconds.toString().padStart(2, '0')})
    </span>
  );
}

function TeacherPortal({ sessions, attendances, user, role }: { sessions: any[], attendances: any[], user: any, role: string }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loadingLoc, setLoadingLoc] = useState(false);
  const [locError, setLocError] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [customCode, setCustomCode] = useState('');
  const [duration, setDuration] = useState('60');
  const [isEditing, setIsEditing] = useState(false);
  const [editCode, setEditCode] = useState('');
  const [editDuration, setEditDuration] = useState('60');

  const isAdmin = role === 'admin';
  const mySessions = isAdmin ? sessions : sessions.filter(s => s.teacherId === user?.uid);
  const activeSession = mySessions.find(s => s.active && (isAdmin || s.teacherId === user?.uid));

  const startSession = () => {
    setLoadingLoc(true);
    setLocError('');

    if (!navigator.geolocation) {
      setLocError(t.geoNotSupported);
      setLoadingLoc(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const shortId = customCode.trim() ? customCode.trim().toUpperCase() : Math.random().toString(36).substring(2, 8).toUpperCase();
        
        try {
          // Check if custom code is already in use
          if (customCode.trim()) {
            const existing = await getDoc(doc(db, 'sessions', shortId));
            if (existing.exists() && existing.data().active) {
              setLocError(t.codeInUse);
              setLoadingLoc(false);
              return;
            }
          }

          // Deactivate older sessions
          const activeOnes = mySessions.filter(s => s.active);
          for (const s of activeOnes) {
            await updateDoc(doc(db, 'sessions', s.id), { active: false });
          }

          const endTime = duration === '0' ? null : Date.now() + (parseInt(duration) * 60 * 1000);

          await setDoc(doc(db, 'sessions', shortId), {
            teacherId: user.uid,
            teacherName: user.displayName || user.email,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            radius: 50,
            active: true,
            timestamp: Date.now(),
            endTime: endTime
          });
          setCustomCode('');
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `sessions/${shortId}`);
        } finally {
          setLoadingLoc(false);
        }
      },
      (error) => {
        setLocError(t.locAccessError);
        setLoadingLoc(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const updateActiveSession = async () => {
    if (!activeSession) return;
    setLoadingLoc(true);
    try {
      const newEndTime = editDuration === '0' ? null : Date.now() + (parseInt(editDuration) * 60 * 1000);
      const newCode = editCode.trim().toUpperCase();

      if (newCode && newCode !== activeSession.id) {
        // Check if new code is in use
        const existing = await getDoc(doc(db, 'sessions', newCode));
        if (existing.exists()) {
          setLocError(t.codeInUse);
          setLoadingLoc(false);
          return;
        }

        // Migrate session
        const batch = writeBatch(db);
        const newSessionRef = doc(db, 'sessions', newCode);
        batch.set(newSessionRef, {
          ...activeSession,
          id: newCode,
          endTime: newEndTime,
          timestamp: Date.now()
        });

        // Update attendances
        const sessionAtts = attendances.filter(a => a.sessionId === activeSession.id);
        sessionAtts.forEach(att => {
          batch.update(doc(db, 'attendances', att.id), { sessionId: newCode });
        });

        batch.delete(doc(db, 'sessions', activeSession.id));
        await batch.commit();
      } else {
        // Just update end time
        await updateDoc(doc(db, 'sessions', activeSession.id), {
          endTime: newEndTime
        });
      }
      setIsEditing(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sessions/${activeSession.id}`);
    } finally {
      setLoadingLoc(false);
    }
  };

  const endSession = async (sessionId: string) => {
    try {
      await updateDoc(doc(db, 'sessions', sessionId), { active: false });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sessions/${sessionId}`);
    }
  };

  const deleteSession = async (sessionId: string) => {
    setConfirmDeleteId(null);
    setDeletingId(sessionId);
    try {
      const batch = writeBatch(db);
      
      // Delete attendance records associated with this session
      const sessionAtts = attendances.filter(a => a.sessionId === sessionId);
      sessionAtts.forEach(att => {
        batch.delete(doc(db, 'attendances', att.id));
      });
      
      // Delete the session itself
      batch.delete(doc(db, 'sessions', sessionId));
      
      await batch.commit();
      if (selectedSessionId === sessionId) setSelectedSessionId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `sessions/${sessionId}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex bg-slate-200/50 p-1 rounded-xl w-full max-w-sm mx-auto">
        <button 
          onClick={() => { setActiveTab('dashboard'); setSelectedSessionId(null); }}
          className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-indigo-700' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t.activeSession}
        </button>
        <button 
          onClick={() => setActiveTab('reports')}
          className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'reports' ? 'bg-white shadow-sm text-indigo-700' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t.pastReports}
        </button>
      </div>

      {activeTab === 'dashboard' && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          {!activeSession ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 shadow-sm">
              <div className="bg-indigo-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <MapPin className="text-indigo-600 w-10 h-10" />
              </div>
              <h2 className="text-2xl font-bold mb-2">{t.startAttendance}</h2>
              <p className="text-slate-500 mb-8 max-w-sm mx-auto">
                {t.generateQRDescription}
              </p>

              <div className="max-w-sm mx-auto space-y-4 mb-8">
                <div className="text-left">
                  <label className="block text-sm font-semibold text-slate-700 mb-1">{t.classCode}</label>
                  <input 
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder={t.customCodePlaceholder}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all uppercase"
                  />
                </div>

                <div className="text-left">
                  <label className="block text-sm font-semibold text-slate-700 mb-1">{t.sessionDuration}</label>
                  <select 
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  >
                    <option value="30">{t.duration30}</option>
                    <option value="60">{t.duration60}</option>
                    <option value="90">{t.duration90}</option>
                    <option value="120">{t.duration120}</option>
                    <option value="0">{t.noLimit}</option>
                  </select>
                </div>
              </div>
              
              {locError && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-6 text-sm flex items-center justify-center gap-2">
                  <ShieldAlert className="w-4 h-4" /> {locError}
                </div>
              )}

              <button 
                onClick={startSession}
                disabled={loadingLoc}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold py-3 px-8 rounded-xl w-full sm:w-auto flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg"
              >
                {loadingLoc ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                {loadingLoc ? t.gettingLocation : t.generateNewQR}
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
                <h2 className="text-lg font-bold text-slate-800 mb-1">{t.scanToAttend}</h2>
                <p className="text-sm font-mono bg-slate-100 px-3 py-1 rounded-md text-slate-600 mb-6 border border-slate-200">
                  {t.code}: {activeSession.id}
                </p>

                {isEditing ? (
                  <div className="w-full max-w-xs mx-auto space-y-3 mb-6 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                    <div className="text-left">
                      <label className="block text-xs font-bold text-indigo-700 mb-1">{t.classCode}</label>
                      <input 
                        type="text"
                        value={editCode}
                        onChange={(e) => setEditCode(e.target.value)}
                        className="w-full p-2 text-sm bg-white border border-indigo-200 rounded-lg outline-none uppercase"
                      />
                    </div>
                    <div className="text-left">
                      <label className="block text-xs font-bold text-indigo-700 mb-1">{t.sessionDuration}</label>
                      <select 
                        value={editDuration}
                        onChange={(e) => setEditDuration(e.target.value)}
                        className="w-full p-2 text-sm bg-white border border-indigo-200 rounded-lg outline-none"
                      >
                        <option value="30">{t.duration30}</option>
                        <option value="60">{t.duration60}</option>
                        <option value="90">{t.duration90}</option>
                        <option value="120">{t.duration120}</option>
                        <option value="0">{t.noLimit}</option>
                      </select>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button 
                        onClick={() => setIsEditing(false)}
                        className="flex-1 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors"
                      >
                        {t.cancel}
                      </button>
                      <button 
                        onClick={updateActiveSession}
                        disabled={loadingLoc}
                        className="flex-1 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-1"
                      >
                        {loadingLoc ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                        {t.confirm}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {activeSession.endTime && (
                      <div className="text-xs font-semibold text-indigo-600 mb-4 flex items-center justify-center gap-1">
                        <History className="w-3 h-3" />
                        {t.endTime}: {new Date(activeSession.endTime).toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit' })}
                        <Countdown targetTime={activeSession.endTime} />
                      </div>
                    )}
                    <button 
                      onClick={() => {
                        setEditCode(activeSession.id);
                        setEditDuration('60');
                        setIsEditing(true);
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-bold mb-4 flex items-center gap-1 mx-auto"
                    >
                      <Settings className="w-3 h-3" /> {t.edit}
                    </button>
                  </>
                )}
                
                <div className="bg-white p-4 rounded-xl border-2 border-indigo-100 shadow-sm mb-6">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${activeSession.id}&color=4f46e5`} 
                    alt="Attendance QR Code" 
                    className="w-48 h-48 mx-auto"
                    referrerPolicy="no-referrer"
                  />
                </div>
                
                <div className="flex items-center justify-center gap-2 text-sm text-slate-500 mb-6 bg-slate-50 px-4 py-2 rounded-lg w-full">
                  <Navigation className="w-4 h-4 text-indigo-500" />
                  <span>{t.geoFenced}</span>
                </div>

                <button 
                  onClick={() => endSession(activeSession.id)}
                  className="text-red-600 font-semibold hover:bg-red-50 py-2 px-4 rounded-lg transition-colors text-sm w-full border border-red-200"
                >
                  {t.endSessionEarly}
                </button>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" /> 
                    {t.liveAttendance}
                  </h3>
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2 py-1 rounded-full">
                    {attendances.filter(a => a.sessionId === activeSession.id && a.status === 'success').length} {t.present}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto max-h-80 -mx-2 px-2 space-y-2">
                  {attendances.filter(a => a.sessionId === activeSession.id).length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2 py-10">
                      <QrCode className="w-8 h-8 opacity-20" />
                      <p className="text-sm">{t.waitingForScans}</p>
                    </div>
                  ) : (
                    attendances.filter(a => a.sessionId === activeSession.id).map((record, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <div>
                          <p className="font-semibold text-sm">{record.studentName}</p>
                          <p className="text-xs text-slate-500">{formatDate(record.timestamp)}</p>
                        </div>
                        {record.status === 'success' ? (
                          <div className="flex items-center gap-1 text-emerald-600 text-xs font-bold">
                            <CheckCircle className="w-4 h-4" /> {record.distance}m
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-red-600 text-xs font-bold">
                            <XCircle className="w-4 h-4" /> {t.outOfRange} ({record.distance}m)
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
          {!selectedSessionId ? (
            <>
              <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                <History className="text-indigo-600 w-5 h-5" />
                <h2 className="font-bold">{t.pastSessions}</h2>
              </div>
              
              <div className="divide-y divide-slate-100">
                {mySessions.filter(s => !s.active).length === 0 ? (
                  <div className="p-8 text-center text-slate-500">{t.noPastSessions}</div>
                ) : (
                  mySessions.filter(s => !s.active).map(session => {
                    const sessionAtts = attendances.filter(a => a.sessionId === session.id);
                    const presentCount = sessionAtts.filter(a => a.status === 'success').length;
                    
                    return (
                      <div key={session.id} className="p-6 hover:bg-slate-50 transition-colors flex items-center justify-between group">
                        <div className="flex-1 cursor-pointer" onClick={() => setSelectedSessionId(session.id)}>
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-bold text-slate-800">{t.code}: {session.id}</h3>
                            <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                              {presentCount} {t.attendees}
                            </span>
                          </div>
                          <p className="text-sm text-slate-500">{formatDate(session.timestamp)}</p>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => setSelectedSessionId(session.id)}
                            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title={t.viewAttendance}
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                          <button 
                            onClick={() => setConfirmDeleteId(session.id)}
                            disabled={deletingId === session.id}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title={t.delete}
                          >
                            {deletingId === session.id ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="animate-in slide-in-from-right-4 duration-300">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <button 
                  onClick={() => setSelectedSessionId(null)}
                  className="flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" /> {t.backToSessions}
                </button>
                <div className="text-right">
                  <h3 className="font-bold text-slate-800">{t.code}: {selectedSessionId}</h3>
                  <p className="text-xs text-slate-500">{formatDate(mySessions.find(s => s.id === selectedSessionId)?.timestamp || 0)}</p>
                </div>
              </div>
              
              <div className="p-6">
                <div className="space-y-3">
                  {attendances.filter(a => a.sessionId === selectedSessionId).length === 0 ? (
                    <p className="text-center py-10 text-slate-400 italic">{t.noAttendees}</p>
                  ) : (
                    attendances.filter(a => a.sessionId === selectedSessionId).map((record, i) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold">
                            {record.studentName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">{record.studentName}</p>
                            <p className="text-xs text-slate-500">{formatDate(record.timestamp)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          {record.status === 'success' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold bg-emerald-50 px-2 py-1 rounded-lg">
                              <CheckCircle className="w-3 h-3" /> {t.present} ({record.distance}m)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 text-xs font-bold bg-red-50 px-2 py-1 rounded-lg">
                              <XCircle className="w-3 h-3" /> {t.outOfRange} ({record.distance}m)
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                
                <div className="mt-8 pt-6 border-t border-slate-100">
                  <button 
                    onClick={() => setConfirmDeleteId(selectedSessionId)}
                    disabled={deletingId === selectedSessionId}
                    className="w-full py-3 rounded-xl border-2 border-red-100 text-red-600 font-bold hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {deletingId === selectedSessionId ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                    {t.delete}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {confirmDeleteId && (
        <ConfirmModal 
          title={t.confirmDelete}
          description={t.confirmDeleteDescription}
          confirmText={t.delete}
          cancelText={t.cancel}
          isDestructive={true}
          onConfirm={() => deleteSession(confirmDeleteId)}
          onCancel={() => setConfirmDeleteId(null)}
        />
      )}
    </div>
  );
}

function StudentPortal({ sessions, user }: { sessions: any[], user: any }) {
  const studentName = user.displayName || user.email;
  const [step, setStep] = useState('scan');
  const [scanResult, setScanResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  
  useEffect(() => {
    let html5QrCode: any = null;
    if (showScanner && step === 'scan' && (window as any).Html5Qrcode) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        try {
          html5QrCode = new (window as any).Html5Qrcode("qr-reader");
          const config = { fps: 10, qrbox: { width: 250, height: 250 } };
          
          html5QrCode.start(
            { facingMode: "environment" },
            config,
            (decodedText: string) => {
              html5QrCode.stop().then(() => {
                setShowScanner(false);
                handleCodeSubmit(decodedText);
              }).catch((err: any) => console.error(err));
            },
            () => { /* quiet ignore */ }
          ).catch((err: any) => {
            console.error("Camera start error", err);
            // Fallback to any camera if environment fails
            html5QrCode.start(
              { facingMode: "user" },
              config,
              (decodedText: string) => {
                html5QrCode.stop().then(() => {
                  setShowScanner(false);
                  handleCodeSubmit(decodedText);
                }).catch((err: any) => console.error(err));
              },
              () => { /* quiet ignore */ }
            ).catch((err2: any) => console.error("Camera start fallback error", err2));
          });
        } catch (e) {
          console.error("Html5Qrcode initialization error", e);
        }
      }, 300);
      return () => {
        clearTimeout(timer);
        if (html5QrCode && html5QrCode.isScanning) {
          html5QrCode.stop().catch((e: any) => console.error("Scanner stop error", e));
        }
      };
    }
  }, [showScanner, step]);

  const processAttendance = async (code: string, studentLat: number, studentLng: number) => {
    const session = sessions.find(s => s.id === code.toUpperCase() && s.active);
    
    if (!session) {
      setScanResult({ status: 'error', msg: t.invalidCode, dist: null });
      setStep('result');
      setLoading(false);
      return;
    }

    // Check for expiry
    if (session.endTime && Date.now() > session.endTime) {
      setScanResult({ status: 'error', msg: t.sessionExpired, dist: null });
      setStep('result');
      setLoading(false);
      return;
    }

    const distance = getDistanceInMeters(studentLat, studentLng, session.lat, session.lng);
    const isSuccess = distance <= session.radius;

    try {
      await addDoc(collection(db, 'attendances'), {
        sessionId: session.id,
        studentName,
        lat: studentLat,
        lng: studentLng,
        distance,
        status: isSuccess ? 'success' : 'failed',
        timestamp: Date.now(),
        studentId: user.uid
      });

      if (isSuccess) {
        setScanResult({ status: 'success', msg: t.attendanceSuccess, dist: distance });
      } else {
        setScanResult({ 
          status: 'error', 
          msg: t.tooFar(distance, session.radius), 
          dist: distance 
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'attendances');
    } finally {
      setStep('result');
      setLoading(false);
    }
  };

  const handleCodeSubmit = (code: string) => {
    setLoading(true);
    setShowScanner(false);

    if (!navigator.geolocation) {
      setScanResult({ status: 'error', msg: t.geoNotSupported, dist: null });
      setStep('result');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        processAttendance(code, position.coords.latitude, position.coords.longitude);
      },
      (error) => {
        setScanResult({ status: 'error', msg: t.gpsError, dist: null });
        setStep('result');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="max-w-md mx-auto">
      {step === 'scan' && (
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm animate-in fade-in zoom-in-95 duration-300">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
               <QrCode className="text-emerald-600" /> {t.scanClassQR}
            </h2>
            <span className="text-sm font-semibold bg-slate-100 px-3 py-1 rounded-full text-slate-600">{studentName}</span>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center">
              <RefreshCw className="w-10 h-10 text-emerald-600 animate-spin mb-4" />
              <p className="font-medium text-slate-600">{t.verifyingLocation}</p>
            </div>
          ) : (
            <>
              {showScanner ? (
                <div className="mb-6 rounded-xl overflow-hidden border-2 border-emerald-100 bg-slate-50">
                  <div id="qr-reader" className="w-full"></div>
                  <button 
                    onClick={() => setShowScanner(false)}
                    className="w-full py-3 text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                  >
                    {t.cancelCamera}
                  </button>
                </div>
              ) : (
                <div className="mb-8">
                  <button 
                    onClick={() => setShowScanner(true)}
                    className="w-full bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-200 text-emerald-800 font-bold py-8 px-4 rounded-2xl flex flex-col items-center justify-center gap-3 transition-colors"
                  >
                    <Camera className="w-10 h-10" />
                    {t.openCamera}
                  </button>
                </div>
              )}

              <div className="relative flex py-4 items-center mb-6">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink-0 mx-4 text-slate-400 text-sm font-medium">{t.orEnterManually}</span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>

              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="例如：CLASS-123"
                  className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none transition-colors uppercase font-mono"
                />
                <button 
                  onClick={() => handleCodeSubmit(manualCode)}
                  disabled={manualCode.trim().length < 3}
                  className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white font-bold py-3 px-6 rounded-xl transition-colors"
                >
                  {t.submit}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {step === 'result' && scanResult && (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm text-center animate-in zoom-in-95 duration-300">
          {scanResult.status === 'success' ? (
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="text-emerald-600 w-10 h-10" />
            </div>
          ) : (
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle className="text-red-600 w-10 h-10" />
            </div>
          )}
          
          <h2 className={`text-2xl font-bold mb-2 ${scanResult.status === 'success' ? 'text-emerald-700' : 'text-red-700'}`}>
            {scanResult.status === 'success' ? t.attendanceRecorded : t.verificationFailed}
          </h2>
          
          <p className="text-slate-600 mb-6">{scanResult.msg}</p>

          <button 
            onClick={() => {
              setStep('scan');
              setManualCode('');
            }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 px-4 rounded-xl transition-colors"
          >
            {t.backToScanner}
          </button>
        </div>
      )}
    </div>
  );
}

function AuthScreen() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const googleProvider = new GoogleAuthProvider();

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100 p-8">
        <div className="text-center mb-8">
          <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="text-indigo-600 w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">{t.welcomeToGeoTrack}</h1>
          <p className="text-slate-500 mt-2">{t.signInWithGoogleDescription}</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-6 text-sm flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" /> <span className="break-all">{error}</span>
          </div>
        )}

        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          type="button"
          className="w-full bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-4 px-4 rounded-xl transition-colors shadow-sm flex justify-center items-center gap-3"
        >
          {loading ? (
            <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
          ) : (
            <>
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {t.signInWithGoogle}
            </>
          )}
        </button>

        <div className="mt-8 text-center">
          <p className="text-xs text-slate-400">
            {t.termsDescription}
          </p>
        </div>
      </div>
    </div>
  );
}
