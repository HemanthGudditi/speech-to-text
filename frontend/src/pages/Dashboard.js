import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { transcriptionAPI, userAPI } from '../services/api';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'zh', label: 'Chinese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ja', label: 'Japanese' },
];

const STATUS_COLORS = {
  COMPLETED: '#22c55e',
  PROCESSING: '#f59e0b',
  UPLOADING: '#3b82f6',
  FAILED: '#ef4444',
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [transcriptions, setTranscriptions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selected, setSelected] = useState(null);
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState('en');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [tab, setTab] = useState('upload'); // 'upload' | 'record'
  const fileInputRef = useRef();
  const audioChunks = useRef([]);
  const pollRef = useRef({});

  useEffect(() => {
    loadData();
    return () => { Object.values(pollRef.current).forEach(clearInterval); };
  }, []);

  const loadData = async () => {
    try {
      const [tRes, pRes] = await Promise.all([transcriptionAPI.getAll(), userAPI.getProfile()]);
      setTranscriptions(tRes.data);
      setProfile(pRes.data);
      tRes.data.forEach(t => {
        if (t.status === 'PROCESSING' || t.status === 'UPLOADING') startPolling(t.id);
      });
    } catch (e) { console.error(e); }
  };

  const startPolling = (id) => {
    if (pollRef.current[id]) return;
    pollRef.current[id] = setInterval(async () => {
      try {
        const res = await transcriptionAPI.getOne(id);
        const t = res.data;
        setTranscriptions(prev => prev.map(x => x.id === id ? t : x));
        if (t.status === 'COMPLETED' || t.status === 'FAILED') {
          clearInterval(pollRef.current[id]);
          delete pollRef.current[id];
          if (selected?.id === id) setSelected(t);
        }
      } catch (e) { clearInterval(pollRef.current[id]); }
    }, 4000);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadMsg('');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('language', language);
    try {
      const res = await transcriptionAPI.upload(fd);
      const newT = res.data.data;
      setTranscriptions(prev => [newT, ...prev]);
      setFile(null);
      fileInputRef.current.value = '';
      setUploadMsg('✅ Uploaded! Transcription in progress...');
      startPolling(newT.id);
      await userAPI.getProfile().then(r => setProfile(r.data));
    } catch (err) {
      setUploadMsg('❌ ' + (err.response?.data?.message || 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunks.current = [];
      mr.ondataavailable = e => audioChunks.current.push(e.data);
      mr.onstop = async () => {
        const blob = new Blob(audioChunks.current, { type: 'audio/webm' });
        const recordedFile = new File([blob], `recording_${Date.now()}.webm`, { type: 'audio/webm' });
        stream.getTracks().forEach(t => t.stop());
        // Auto upload
        setUploading(true);
        setUploadMsg('Uploading recording...');
        const fd = new FormData();
        fd.append('file', recordedFile);
        fd.append('language', language);
        try {
          const res = await transcriptionAPI.upload(fd);
          const newT = res.data.data;
          setTranscriptions(prev => [newT, ...prev]);
          setUploadMsg('✅ Recording uploaded! Transcribing...');
          startPolling(newT.id);
        } catch (err) {
          setUploadMsg('❌ Upload failed');
        } finally {
          setUploading(false);
        }
      };
      mr.start();
      setMediaRecorder(mr);
      setRecording(true);
    } catch (err) {
      alert('Microphone access denied.');
    }
  };

  const stopRecording = () => {
    mediaRecorder?.stop();
    setRecording(false);
    setMediaRecorder(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this transcription?')) return;
    await transcriptionAPI.delete(id);
    setTranscriptions(prev => prev.filter(t => t.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const handleDownload = async (id, filename) => {
    const res = await transcriptionAPI.download(id);
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcript_${filename || id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatBytes = (b) => {
    if (!b) return '';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  };

  const formatDate = (d) => d ? new Date(d).toLocaleString() : '';

  return (
    <div style={S.page}>
      {/* Sidebar */}
      <div style={S.sidebar}>
        <div style={S.logo}>🎙️ SpeechScribe</div>
        <div style={S.userCard}>
          <div style={S.avatar}>{user?.username?.[0]?.toUpperCase()}</div>
          <div>
            <div style={S.uname}>{user?.fullName || user?.username}</div>
            <div style={S.uemail}>{user?.email}</div>
          </div>
        </div>
        {profile && (
          <div style={S.statsBox}>
            <div style={S.statItem}><span style={S.statNum}>{profile.totalTranscriptions}</span><span style={S.statLabel}>Total</span></div>
            <div style={S.statItem}><span style={S.statNum}>{transcriptions.filter(t => t.status === 'COMPLETED').length}</span><span style={S.statLabel}>Done</span></div>
            <div style={S.statItem}><span style={S.statNum}>{transcriptions.filter(t => t.status === 'PROCESSING').length}</span><span style={S.statLabel}>Processing</span></div>
          </div>
        )}
        <button style={S.logoutBtn} onClick={() => { logout(); navigate('/login'); }}>Sign Out</button>
      </div>

      {/* Main */}
      <div style={S.main}>
        {/* Upload / Record Panel */}
        <div style={S.uploadCard}>
          <div style={S.tabs}>
            <button style={tab === 'upload' ? S.tabActive : S.tab} onClick={() => setTab('upload')}>📁 Upload File</button>
            <button style={tab === 'record' ? S.tabActive : S.tab} onClick={() => setTab('record')}>🎤 Record</button>
          </div>

          <div style={S.langRow}>
            <label style={S.label}>Language</label>
            <select style={S.select} value={language} onChange={e => setLanguage(e.target.value)}>
              {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>

          {tab === 'upload' ? (
            <form onSubmit={handleUpload} style={S.form}>
              <div style={S.dropzone} onClick={() => fileInputRef.current.click()}>
                <div style={S.dropIcon}>🎵</div>
                <div style={S.dropText}>{file ? file.name : 'Click to select audio file'}</div>
                <div style={S.dropSub}>MP3, WAV, M4A, WEBM, OGG · Max 50MB</div>
                <input ref={fileInputRef} type="file" accept="audio/*,video/*" style={{ display: 'none' }}
                  onChange={e => setFile(e.target.files[0])} />
              </div>
              <button style={{ ...S.uploadBtn, opacity: (!file || uploading) ? 0.6 : 1 }}
                type="submit" disabled={!file || uploading}>
                {uploading ? '⏳ Uploading...' : '🚀 Upload & Transcribe'}
              </button>
            </form>
          ) : (
            <div style={S.recordArea}>
              <div style={{ ...S.recordCircle, background: recording ? '#ef4444' : '#6366f1' }}>
                {recording ? '🔴' : '🎤'}
              </div>
              <p style={S.recordStatus}>{recording ? '● Recording in progress...' : 'Click to start recording'}</p>
              {!recording ? (
                <button style={S.uploadBtn} onClick={startRecording} disabled={uploading}>
                  Start Recording
                </button>
              ) : (
                <button style={{ ...S.uploadBtn, background: '#ef4444' }} onClick={stopRecording}>
                  ⏹ Stop & Transcribe
                </button>
              )}
            </div>
          )}

          {uploadMsg && <div style={uploadMsg.startsWith('✅') ? S.successMsg : S.errorMsg}>{uploadMsg}</div>}
        </div>

        {/* Transcriptions List */}
        <div style={S.listSection}>
          <h2 style={S.listTitle}>Transcription History</h2>
          {transcriptions.length === 0 ? (
            <div style={S.empty}>No transcriptions yet. Upload an audio file to get started!</div>
          ) : (
            transcriptions.map(t => (
              <div key={t.id} style={{ ...S.card, borderLeft: `4px solid ${STATUS_COLORS[t.status] || '#475569'}` }}
                onClick={() => setSelected(t)}>
                <div style={S.cardHeader}>
                  <div style={S.cardName}>{t.originalFileName}</div>
                  <span style={{ ...S.badge, background: STATUS_COLORS[t.status] + '22', color: STATUS_COLORS[t.status] }}>
                    {t.status}
                  </span>
                </div>
                <div style={S.cardMeta}>
                  <span>{formatDate(t.createdAt)}</span>
                  {t.fileSize && <span>{formatBytes(t.fileSize)}</span>}
                  {t.language && <span>🌐 {t.language.toUpperCase()}</span>}
                  {t.confidenceScore && <span>✨ {(t.confidenceScore * 100).toFixed(0)}%</span>}
                </div>
                {t.transcriptText && t.status === 'COMPLETED' && (
                  <p style={S.preview}>{t.transcriptText.substring(0, 120)}{t.transcriptText.length > 120 ? '...' : ''}</p>
                )}
                <div style={S.cardActions}>
                  {t.status === 'COMPLETED' && (
                    <button style={S.actionBtn} onClick={e => { e.stopPropagation(); handleDownload(t.id, t.originalFileName); }}>
                      ⬇ Download
                    </button>
                  )}
                  <button style={{ ...S.actionBtn, color: '#f87171' }} onClick={e => { e.stopPropagation(); handleDelete(t.id); }}>
                    🗑 Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div style={S.overlay} onClick={() => setSelected(null)}>
          <div style={S.modal} onClick={e => e.stopPropagation()}>
            <div style={S.modalHeader}>
              <h3 style={S.modalTitle}>{selected.originalFileName}</h3>
              <button style={S.closeBtn} onClick={() => setSelected(null)}>✕</button>
            </div>
            <div style={S.modalMeta}>
              <span style={{ ...S.badge, background: STATUS_COLORS[selected.status] + '22', color: STATUS_COLORS[selected.status] }}>{selected.status}</span>
              {selected.confidenceScore && <span style={S.metaChip}>✨ Confidence: {(selected.confidenceScore * 100).toFixed(1)}%</span>}
              {selected.language && <span style={S.metaChip}>🌐 {selected.language.toUpperCase()}</span>}
            </div>
            <div style={S.transcript}>
              {selected.transcriptText || (selected.status === 'PROCESSING' ? '⏳ Transcription in progress...' : 'No transcript available.')}
            </div>
            {selected.status === 'COMPLETED' && (
              <button style={S.uploadBtn} onClick={() => handleDownload(selected.id, selected.originalFileName)}>
                ⬇ Download Transcript
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  page: { display: 'flex', minHeight: '100vh', background: '#0f172a', color: '#f1f5f9', fontFamily: 'system-ui, sans-serif' },
  sidebar: { width: '260px', background: '#1e293b', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '20px', borderRight: '1px solid #334155' },
  logo: { fontSize: '20px', fontWeight: 700, color: '#818cf8' },
  userCard: { display: 'flex', alignItems: 'center', gap: '12px' },
  avatar: { width: '40px', height: '40px', borderRadius: '50%', background: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '18px', flexShrink: 0 },
  uname: { fontWeight: 600, fontSize: '14px' },
  uemail: { fontSize: '12px', color: '#64748b' },
  statsBox: { background: '#0f172a', borderRadius: '12px', padding: '16px', display: 'flex', justifyContent: 'space-around' },
  statItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' },
  statNum: { fontSize: '22px', fontWeight: 700, color: '#818cf8' },
  statLabel: { fontSize: '11px', color: '#64748b' },
  logoutBtn: { marginTop: 'auto', padding: '10px', background: 'transparent', border: '1px solid #334155', color: '#94a3b8', borderRadius: '8px', cursor: 'pointer', fontSize: '14px' },
  main: { flex: 1, padding: '32px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' },
  uploadCard: { background: '#1e293b', borderRadius: '16px', padding: '28px', maxWidth: '640px' },
  tabs: { display: 'flex', gap: '8px', marginBottom: '20px' },
  tab: { padding: '8px 18px', background: 'transparent', border: '1px solid #334155', color: '#94a3b8', borderRadius: '8px', cursor: 'pointer', fontSize: '14px' },
  tabActive: { padding: '8px 18px', background: '#6366f1', border: '1px solid #6366f1', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontSize: '14px' },
  langRow: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' },
  label: { color: '#94a3b8', fontSize: '14px', whiteSpace: 'nowrap' },
  select: { padding: '8px 12px', background: '#0f172a', border: '1px solid #334155', color: '#f1f5f9', borderRadius: '8px', fontSize: '14px' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  dropzone: { border: '2px dashed #334155', borderRadius: '12px', padding: '32px', textAlign: 'center', cursor: 'pointer', transition: 'border-color 0.2s' },
  dropIcon: { fontSize: '36px', marginBottom: '8px' },
  dropText: { color: '#e2e8f0', fontWeight: 500, marginBottom: '4px' },
  dropSub: { color: '#64748b', fontSize: '13px' },
  uploadBtn: { padding: '13px 20px', background: '#6366f1', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '15px', fontWeight: 600, cursor: 'pointer', width: '100%' },
  recordArea: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '20px 0' },
  recordCircle: { width: '72px', height: '72px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '30px' },
  recordStatus: { color: '#94a3b8', margin: 0 },
  successMsg: { color: '#86efac', background: '#14532d', padding: '10px 14px', borderRadius: '8px', fontSize: '14px', marginTop: '12px' },
  errorMsg: { color: '#fca5a5', background: '#7f1d1d', padding: '10px 14px', borderRadius: '8px', fontSize: '14px', marginTop: '12px' },
  listSection: { flex: 1 },
  listTitle: { margin: '0 0 16px', fontSize: '18px', fontWeight: 600 },
  empty: { color: '#64748b', textAlign: 'center', padding: '40px', background: '#1e293b', borderRadius: '12px' },
  card: { background: '#1e293b', borderRadius: '12px', padding: '18px 20px', marginBottom: '12px', cursor: 'pointer', transition: 'background 0.2s' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' },
  cardName: { fontWeight: 600, fontSize: '15px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60%' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 600 },
  cardMeta: { display: 'flex', gap: '14px', fontSize: '12px', color: '#64748b', marginBottom: '8px', flexWrap: 'wrap' },
  preview: { color: '#94a3b8', fontSize: '13px', margin: '0 0 8px', lineHeight: 1.5 },
  cardActions: { display: 'flex', gap: '10px', marginTop: '8px' },
  actionBtn: { padding: '5px 12px', background: 'transparent', border: '1px solid #334155', color: '#94a3b8', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modal: { background: '#1e293b', borderRadius: '16px', padding: '28px', width: '90%', maxWidth: '680px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', gap: '16px' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  modalTitle: { margin: 0, fontSize: '18px', fontWeight: 600, wordBreak: 'break-word' },
  closeBtn: { background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '18px', cursor: 'pointer', padding: '4px 8px' },
  modalMeta: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  metaChip: { padding: '3px 10px', background: '#0f172a', borderRadius: '20px', fontSize: '12px', color: '#94a3b8' },
  transcript: { flex: 1, overflowY: 'auto', background: '#0f172a', borderRadius: '10px', padding: '16px', fontSize: '15px', lineHeight: 1.7, color: '#e2e8f0', whiteSpace: 'pre-wrap', minHeight: '120px', maxHeight: '40vh' },
};
