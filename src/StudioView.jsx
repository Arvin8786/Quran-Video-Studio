import {DIRECT_POSTING} from './service.js';
import proeaseLabsMark from './assets/proease-labs-mark.png';
import quranStudioMark from './assets/quran-studio-mark.png';
import quranStudioLogo from './assets/quran-studio-logo.jpg';
import {PROEASE_LABS_HOME,PROEASE_LABS_WHATSAPP} from './proease-links.js';
import {SHARE_APPS,fullCaption,deviceKind} from './share-links.js';
import {recorderMime,NATURE_SOUND_OPTIONS,NATURE_LENGTH_OPTIONS,EXPORT_SIZES,exportDimensions,usableExportSize,estimateExportBytes,formatClock,longestExport,recitationSeconds} from './browser-renderer.js';
import {googleLoginClientId,renderGoogleButton,exchangeGoogleCredential} from './google-login.js';
import {SEARCH_PROVIDERS} from './backgrounds.js';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines, BookOpen, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, Clapperboard, Copy, Download, ExternalLink, Film, Globe, ImagePlus, Leaf, Link2, LoaderCircle, Maximize2, Menu, MessageCircle, Monitor, Pause, Play, Plus, RefreshCw, Search, ShieldCheck, Settings2, SlidersHorizontal, Smartphone, Sparkles, Square, Type, Upload, WandSparkles, X, Youtube, Palette, Share2, Zap, Hourglass , ScrollText , Users } from 'lucide-react';
import LessonPicker from './LessonPicker.jsx';
import PosterStudio from './PosterStudio.jsx';
import { AccountDialog, MembersPage, useAccount } from './AccountGate.jsx';
import { HADITH_POSTERS } from './hadith-source.js';

import { lessonTitle } from './quran-lessons.js';
import { publicationTarget } from './publication.js';
import { loadGoogleSignIn } from './youtube-direct.js';
const MODES = [{
  id: 'lessons',
  name: 'Quran Lessons',
  short: 'Lessons',
  icon: Sparkles,
  description: 'A verse. A little perspective.'
}, {
  id: 'quran',
  name: 'Full Surahs',
  short: 'Full Surahs',
  icon: BookOpen,
  description: 'Let every verse be heard.'
}, {
  id: 'reflection',
  name: 'P.T.P Reflection',
  short: 'Reflection',
  icon: Leaf,
  description: 'A moment to breathe and reflect.'
}, {
  id: 'nature',
  name: 'Nature Loop',
  short: 'Nature',
  icon: Film,
  description: 'Let the scenery tell the story.'
}];
const titleCase = text => text.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());
function Dialog({
  title,
  subtitle,
  children,
  onClose
}) {
  const panel = useRef(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const keydown = event => {
      if (event.key === 'Escape') close.current();
      if (event.key === 'Tab') {
        const nodes = [...panel.current.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')];
        const first = nodes[0],
          last = nodes.at(-1);
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keydown);
      previous?.focus();
    };
  }, []);
  return <div className="dialog-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}><section className="studio-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}><div className="dialog-heading"><div><span className="eyebrow">QURAN STUDIO</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>{children}</section></div>;
}
function GoogleSignIn({base,onSignedIn,onError}){
  const box=useRef(null);const [clientId,setClientId]=useState('');
  useEffect(()=>{let live=true;setClientId('');if(!base)return;
    const wait=setTimeout(()=>googleLoginClientId(base).then(id=>{if(live)setClientId(id);}),700);return()=>{live=false;clearTimeout(wait);};},[base]);
  useEffect(()=>{if(!clientId||!box.current)return;
    renderGoogleButton(box.current,clientId,async credential=>{try{onSignedIn(await exchangeGoogleCredential(base,credential));}catch(error){onError(error.message);}}).catch(error=>onError(error.message));},[clientId,base]);
  if(!clientId)return null;
  return <div className="google-signin"><div ref={box} style={{minHeight:44}}/><p className="help-copy">Sign in with the Google account that owns this studio. No access key needed.</p></div>;
}

function PlatformMark({
  id,
  large = false
}) {
  return <span className={`platform-mark ${id} ${large ? 'large' : ''}`}>{id === 'youtube' ? <Youtube size={large ? 24 : 18} /> : id === 'facebook' ? <span>f</span> : id === 'threads' ? <span>@</span> : id === 'muse' ? <span>M</span> : <Film size={18} />}</span>;
}
export default function StudioView(props) {
  const {
    activeMode,
    setActiveMode,
    reflectionQuote,
    setReflectionQuote,
    reflectionTextLines,
    setReflectionTextLines,
    reflectionVoiceoverScript,
    setReflectionVoiceoverScript,
    reflectionFontSize,
    setReflectionFontSize,
    arabicFontScale,
    setArabicFontScale,
    translationFontScale,
    setTranslationFontScale,
    fontPreset,
    applyFontPreset,
    socialChannels,
    autoPostOnFinish,
    setAutoPostEnabled,
    showSocialModal,
    setShowSocialModal,
    connectingChannel,
    setConnectingChannel,
    authConnectingTab,
    setAuthConnectingTab,
    verifyingToken,
    authError,
    setAuthError,
    authStatusInfo,
    publishModalData,
    publishedHistory,
    previewVoiceover,
    surahs,
    selectedSurah,
    setSelectedSurah,
    selectedLesson,
    lessonWithQuote,
    setSelectedLesson,
    lessonCategory,
    setLessonCategory,
    lessonSearch,
    setLessonSearch,
    selectedReciter,
    meaningLanguage,
    setMeaningLanguage,
    meaningOptions = [],
    setSelectedReciter,
    ayahData,
    currentAyahIndex,
    isPlaying,
    selectedVideoUrl,
    setSelectedVideoUrl,
    bgCategory,
    setBgCategory,
    processingSpeed,
    setProcessingSpeed,
    statusText,
    downloadUrl,
    aspectRatio,
    setAspectRatio,
    copiedField,
    shareStatus,
    setShareStatus,
    showAiModal,
    setShowAiModal,
    logoUrl,
    setLogoUrl,
    bgTab,
    setBgTab,
    searchKeys,
    updateSearchKey,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    runBackgroundSearch,
    canvasRef,
    videoRef,
    audioRefA,
    audioRefB,
    isBackendRendering,
    handleBackendVideoRender,
    startPlaybackOrRecording,
    stopPlayback,
    filteredPresets,
    captionsKit,
    copyToClipboard,
    handleOpenInApp,
    publishToConnectedAccounts,
    handleToggleAutoPost,
    handleDisconnectSocial,
    handleVerifyAndSaveToken,
    handleLaunchOAuthPopup,
    handleConnectYoutubeDirect,
    googleClientId,
    handleNativeShare,
    renderEngine,setRenderEngine,natureDuration,setNatureDuration,natureSound,setNatureSound,serviceState,saveServiceConfig,serviceConfig,tikTokCreator,tikTokSettings,setTikTokSettings,
    completedAsset,
    updateAsset,
    isPublishing,
    inspectorTab,
    setInspectorTab,
    workspaceTab,
    setWorkspaceTab,
    mobileMenuOpen,
    setMobileMenuOpen,
    setLoadVersion,
    loadError,
    renderPhase,
    renderProgress,
    exportSize,
    setExportSize,
    exportSupport,
    exportInfo,
    natureVolume,
    setNatureVolume,
    natureUnder,
    setNatureUnder,
    capacity,
    prepareExport,
    knownDurations = {},
    downloadFilename,
    backgroundStatus,
    authForm,
    setAuthForm,
    PRESET_VIDEOS,
    RECITERS_METADATA,
    buildPtpReflectionPackage,
    generateAIShortsScript
  } = props;
  const account = useAccount();
  const [showAccount, setShowAccount] = useState(false);
  useEffect(() => { if (workspaceTab === 'members' && !account.isOwner) setWorkspaceTab('studio'); }, [workspaceTab, account.isOwner]);
  const [showHelp, setShowHelp] = useState(false),
    [reflectionPrompt, setReflectionPrompt] = useState(reflectionQuote),
    [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showServiceSettings,setShowServiceSettings]=useState(false);
  // Phones show one step at a time: pick the content, style it, then export and share. Computers show all three side by side.
  const [step,setStep]=useState('pick');
  const goToStep=next=>{
    setStep(next);
    if(next==='pick')setInspectorTab('content');
    if(next==='voice')setInspectorTab('voice');
    if(next==='style'&&['content','voice'].includes(inspectorTab))setInspectorTab('scene');
    if(next==='export')prepareExport?.();
    if(window.matchMedia?.('(max-width: 900px)').matches)window.scrollTo({top:0,behavior:'smooth'});
  };
  const resultRef=useRef(null);
  useEffect(()=>{if(completedAsset&&window.matchMedia?.('(max-width: 900px)').matches){setStep('export');setTimeout(()=>resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'}),60);}},[completedAsset?.id]);
  useEffect(()=>{if(isBackendRendering)setStep('export');},[isBackendRendering]);
  const [serviceForm,setServiceForm]=useState(()=>serviceConfig());
  const [serviceError,setServiceError]=useState('');
 const [youtubeForm,setYoutubeForm]=useState({clientId:'',privacy:'public'});
 // Without a publishing service, YouTube still posts straight from this page.
 const directPosting=!serviceState.connected&&!serviceConfig().base;
  const DISPLAY={youtube:'YouTube',facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok'};
  const outputFormat=renderEngine==='browser'?(recorderMime().includes('mp4')?'MP4':'WebM'):'MP4';
  const stageRef = useRef(null);
  useEffect(() => {
    if (publishModalData) setShowUploadDialog(true);
  }, [publishModalData?.operationId]);
  const mode = MODES.find(item => item.id === activeMode);
  const projectTitle = activeMode === 'lessons' ? lessonTitle(selectedLesson) : activeMode === 'quran' ? selectedSurah ? `Surah ${selectedSurah.englishName}` : 'A new recitation' : activeMode === 'reflection' ? 'A moment of reflection' : 'A little closer to nature';
  const connected = socialChannels.filter(channel => channel.connected),
    selected = connected.filter(channel => channel.autoPost);
  const canExport = !isBackendRendering && !isPlaying && !isPublishing && (['nature', 'reflection'].includes(activeMode) || ayahData.length > 0);
  const assetLocked = isPublishing || (completedAsset && Object.values(completedAsset.outcomes).some(outcome => ['uploaded', 'review', 'processing'].includes(outcome.status)));
  const pending = selected.filter(channel => !['uploaded', 'review'].includes(completedAsset?.outcomes[publicationTarget(channel)]?.status));
  const chooseMode = id => {
    setActiveMode(id);
    setWorkspaceTab('studio');
    setInspectorTab('content');
    setMobileMenuOpen(false);
    setAspectRatio(['lessons', 'reflection'].includes(id) ? '9:16' : '16:9');
  };
  const chooseBackground = file => {
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      setShareStatus('Choose an MP4 or WebM video.');
      return;
    }
    if (file.size > 70 * 1024 * 1024) {
      setShareStatus('Choose a background under 70 MB.');
      return;
    }
    setSelectedVideoUrl(URL.createObjectURL(file));
    setShareStatus('Background added to your next video.');
  };
  const chooseLogo = file => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setShareStatus('Choose a PNG, JPG or WebP logo under 5 MB.');
      return;
    }
    setLogoUrl(URL.createObjectURL(file));
  };
  const updateCaption = (key, value) => {
    if (completedAsset && !assetLocked) updateAsset({
      ...completedAsset,
      metadata: {
        ...completedAsset.metadata,
        [key]: value
      }
    });
  };
  const connect = channel => {
    if(directPosting&&channel.id==='youtube'){
      setShowSocialModal(true);setConnectingChannel(channel);setAuthError('');
      setYoutubeForm({clientId:googleClientId(),privacy:channel.privacy||'public'});
      if(googleClientId())loadGoogleSignIn().catch(()=>{});
      return;
    }
    if(!serviceState.connected){
      setShowSocialModal(false);setConnectingChannel(null);setServiceForm(serviceConfig());setServiceError(directPosting?`${DISPLAY[channel.id]} needs a publishing server. YouTube can post straight from this page; for ${DISPLAY[channel.id]}, use “Share video file” on your phone.`:'Connect the publishing service before linking your social accounts.');setShowServiceSettings(true);return;
    }
    setConnectingChannel(channel);
    setAuthError('');
    setAuthForm({
      token: '',
      pageId: '',
      privacy: channel.privacy || 'public'
    });
  };
  const effectiveSize = renderEngine === 'browser' ? usableExportSize(exportSize, exportSupport) : '1080p';
  const isIPhone = typeof navigator !== 'undefined' && deviceKind(navigator.userAgent, navigator.maxTouchPoints) === 'ios';
  const canShareFile = typeof navigator !== 'undefined' && !!navigator.share && !!completedAsset && (() => { try { return navigator.canShare?.({ files: [completedAsset.file] }); } catch { return false; } })();
  const estimatedSeconds = activeMode === 'nature' ? natureDuration : activeMode === 'reflection' ? 15 : Math.max(5, recitationSeconds(ayahData, knownDurations, processingSpeed));
  const longScene = activeMode === 'nature' && natureDuration > 300;
  const estimatedMB = Math.max(1, Math.round(estimateExportBytes(effectiveSize, estimatedSeconds, longScene) / 1048576));
  const sizeText = megabytes => megabytes >= 1024 ? `${(megabytes / 1024).toFixed(1)} GB` : `${megabytes} MB`;
  const longestNature = capacity ? longestExport(capacity, effectiveSize, 'nature') : Infinity;
  const tooLong = activeMode === 'nature' && natureDuration > longestNature;
  const fastExport = renderEngine === 'browser' && exportSupport.fast && !(typeof localStorage !== 'undefined' && (() => { try { return localStorage.getItem('proease_export_engine') === 'recorder'; } catch { return false; } })());
  const hasVoice = ['quran', 'lessons'].includes(activeMode);
  useEffect(() => { if (!hasVoice && step === 'voice') setStep('style'); if (!hasVoice && inspectorTab === 'voice') setInspectorTab('content'); }, [hasVoice, step, inspectorTab]);
  const STEPS = [['pick', 'Choose', BookOpen], ...(hasVoice ? [['voice', 'Reciter & language', AudioLines]] : []), ['style', 'Style', Palette], ['export', 'Export & share', Share2]];
  const stepIndex = STEPS.findIndex(([id]) => id === step);
  const stepNumber = id => Math.max(1, STEPS.findIndex(([key]) => key === id) + 1);
  const selectionLabel = activeMode === 'lessons' ? `${lessonTitle(selectedLesson)}` : activeMode === 'quran' ? (selectedSurah ? `Surah ${selectedSurah.englishName}` : 'Choose a Surah') : activeMode === 'nature' ? `Nature · ${NATURE_LENGTH_OPTIONS.find(([value]) => value === natureDuration)?.[1] || ''}` : 'Reflection short';
  const exportLabel = (() => { const [name, short] = EXPORT_SIZES.find(([value]) => value === effectiveSize); const {width, height} = exportDimensions(name, aspectRatio); return {name, short, dims: `${width} × ${height}`}; })();
  const previewLabel = activeMode === 'nature' ? 'Preview Nature Loop' : activeMode === 'reflection' ? 'Preview Short' : 'Preview Recitation';
  const captured = completedAsset?.metadata || captionsKit;
  return <div className="studio-app">
    <aside className={`app-rail ${mobileMenuOpen ? 'rail-open' : ''}`} aria-label="Main navigation">
      <a className="brand" href="#studio" onClick={event => {
        event.preventDefault();
        setWorkspaceTab('studio');
        setMobileMenuOpen(false);
      }}><img className="brand-symbol brand-logo" src={quranStudioMark} alt="" aria-hidden="true" /><span>Quran<span className="brand-dot">.</span><small>Studio</small></span></a>
      <span className="nav-caption">WORKSPACE</span><nav className="main-nav">
        <button className={workspaceTab === 'studio' ? 'selected' : ''} onClick={() => {
          setWorkspaceTab('studio');
          setMobileMenuOpen(false);
        }}><Clapperboard size={18} />Video studio</button>
        <button disabled={isBackendRendering || isPlaying} className={workspaceTab === 'poster' ? 'selected' : ''} onClick={() => {
          setWorkspaceTab('poster');
          setMobileMenuOpen(false);
        }}><BookOpen size={18} />Verse poster</button>
        {HADITH_POSTERS && <button disabled={isBackendRendering || isPlaying} className={workspaceTab === 'hadith' ? 'selected' : ''} onClick={() => {
          setWorkspaceTab('hadith');
          setMobileMenuOpen(false);
        }}><ScrollText size={18} />Hadith poster</button>}
        {account.isOwner && <button className={workspaceTab === 'members' ? 'selected' : ''} onClick={() => {
          setWorkspaceTab('members');
          setMobileMenuOpen(false);
        }}><Users size={18} />Members</button>}
      </nav>
      {account.user && <button className="rail-account" onClick={() => { setShowAccount(true); setMobileMenuOpen(false); }}><span className="member-avatar">{(account.profile?.name || account.user.email || '?').slice(0, 1).toUpperCase()}</span><span><strong>{account.profile?.name || 'Account'}</strong><small>Account and privacy</small></span><ChevronRight size={15} /></button>}<button className="rail-help" onClick={() => setShowHelp(true)}><CircleHelp size={17} />Getting started<ArrowUpRight size={14} /></button><div className="rail-footer"><img className="mini-avatar" src={proeaseLabsMark} alt="" aria-hidden="true" /><span>Quran Studio<small>A proud product of ProEase Labs™</small></span></div><div className="proease-links"><a className="proease-visit" href={PROEASE_LABS_HOME} target="_blank" rel="noopener noreferrer"><img src={proeaseLabsMark} alt="" aria-hidden="true" /><span><strong>Visit ProEase Labs</strong><small>Click here to view the ProEase Labs homepage and discover more</small></span><ArrowUpRight size={14} /></a><a className="proease-whatsapp" href={PROEASE_LABS_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} />WhatsApp ProEase Labs</a></div>
    </aside>
    {mobileMenuOpen && <button className="rail-backdrop" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} />}
    <div className="app-content" id="studio"><header className="app-topbar"><div className="breadcrumb"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><Menu size={20} /></button><img className="topbar-logo" src={quranStudioMark} alt="Quran Studio" /><span>Workspace</span><ChevronRight size={14} /><strong>{PAGES[workspaceTab]?.crumb || 'Video studio'}</strong></div><div className="topbar-actions"><button className="icon-button" aria-label="Open studio guide" onClick={() => setShowHelp(true)}><CircleHelp size={18} /></button><button className="icon-button" aria-label="Publishing service settings" onClick={()=>{setServiceForm(serviceConfig());setShowServiceSettings(true);}}><Settings2 size={18}/></button></div></header>
      <div className="page-content"><div className="page-heading"><div><div className="eyebrow"><span />{PAGES[workspaceTab]?.eyebrow || 'QURAN STUDIO'}</div><h1>{PAGES[workspaceTab]?.title || 'Create a video'}</h1><p>{PAGES[workspaceTab]?.text || 'Choose a passage, pick the reciter and language, style it, then share.'}</p></div>{workspaceTab === 'studio' ? <button className="button button-secondary heading-action" onClick={() => setShowAiModal(true)}><Plus size={16} />Caption ideas</button> : <button className="button button-secondary heading-action" onClick={() => setWorkspaceTab('studio')}><Clapperboard size={16} />Back to videos</button>}</div>
      {shareStatus && <div className="notice" role="status"><CircleHelp size={16} /><span>{shareStatus}</span><button className="icon-button" aria-label="Dismiss message" onClick={() => setShareStatus('')}><X size={15} /></button></div>}
      {workspaceTab === 'members' ? <MembersPage /> : workspaceTab === 'poster' || (workspaceTab === 'hadith' && HADITH_POSTERS) ? <><PosterStudio key={workspaceTab} kind={workspaceTab === 'hadith' ? 'hadith' : 'quran'} onStatus={setShareStatus} /><footer className="studio-footer"><span><img className="footer-logo" src={quranStudioMark} alt="" aria-hidden="true" />Quran Studio</span><span className="proease-mark"><img className="proease-mark-badge" src={proeaseLabsMark} alt="" aria-hidden="true" /><span>A proud product of <b>ProEase Labs</b><sup>™</sup></span></span><button onClick={() => setShowHelp(true)}>Help<ArrowUpRight size={12} /></button><div className="proease-links"><a className="proease-visit" href={PROEASE_LABS_HOME} target="_blank" rel="noopener noreferrer"><img src={proeaseLabsMark} alt="" aria-hidden="true" /><span><strong>Visit ProEase Labs</strong><small>Click here to view the ProEase Labs homepage and discover more</small></span><ArrowUpRight size={14} /></a><a className="proease-whatsapp" href={PROEASE_LABS_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} />WhatsApp ProEase Labs</a></div><small className="text-credit">English meaning: Saheeh International, QuranEnc.com v1.1.2 · Arabic: The Noble Quran Encyclopedia</small></footer></> : workspaceTab === 'history' ? <section className="surface history-page"><div className="section-heading"><div><span className="eyebrow">PUBLISHING</span><h2>Recent activity</h2></div><span className="neutral-pill">{publishedHistory.length} uploads</span></div>{publishedHistory.length ? <div className="history-list">{publishedHistory.map(item => <div className="history-row" key={item.id}><span className="history-icon"><CheckCheck size={20} /></span><div><strong>{item.title}</strong><p>{item.channelNames}</p></div><time>{item.date}</time></div>)}</div> : <div className="empty-state"><Globe size={32} /><h3>Your next story starts here.</h3><p>Confirmed uploads will appear here once you publish a video.</p><button className="button button-primary" onClick={() => setWorkspaceTab('studio')}>Create a video<ArrowRight size={16} /></button></div>}</section> : <>
        <div className="mode-bar" role="tablist" aria-label="Studio mode">{MODES.map(item => <button role="tab" aria-label={item.name} aria-selected={activeMode === item.id} key={item.id} className={activeMode === item.id ? 'active' : ''} disabled={isBackendRendering} onClick={() => chooseMode(item.id)}><item.icon size={18} /><span>{item.short}</span>{activeMode === item.id && <span className="active-dot" />}</button>)}</div>
        <nav className="stepper" aria-label="Steps">{STEPS.map(([id, label, Icon], index) => <button key={id} type="button" className={`${step === id ? 'current' : ''} ${index < stepIndex ? 'done' : ''}`} aria-current={step === id ? 'step' : undefined} onClick={() => goToStep(id)}><span className="step-number">{index < stepIndex ? <Check size={13} /> : index + 1}</span><span className="step-label"><Icon size={14} />{label}</span></button>)}</nav>
        <div className={`studio-grid step-${step} ${isBackendRendering ? 'rendering' : ''}`}>
          <section className="surface inspector"><div className="inspector-heading"><div><span className="eyebrow">{`STEP ${stepNumber(inspectorTab === 'content' ? 'pick' : inspectorTab === 'voice' ? 'voice' : 'style')} · ${INSPECTOR_HEADINGS[inspectorTab]?.[0] || 'CHOOSE'}`}</span><h2>{INSPECTOR_HEADINGS[inspectorTab]?.[1] || 'What to recite'}</h2></div><SlidersHorizontal size={18} /></div><div className="inspector-tabs" role="tablist" aria-label="Editor settings">{[{
                  id: 'content',
                  label: 'Content',
                  icon: BookOpen
                }, ...(hasVoice ? [{
                  id: 'voice',
                  label: 'Voice',
                  icon: AudioLines
                }] : []), {
                  id: 'scene',
                  label: 'Scenery',
                  icon: ImagePlus
                }, {
                  id: 'style',
                  label: 'Style',
                  icon: Type
                }].map(tab => <button role="tab" aria-selected={inspectorTab === tab.id} key={tab.id} className={`${tab.id}-tab${inspectorTab === tab.id ? ' active' : ''}`} onClick={() => setInspectorTab(tab.id)}><tab.icon size={15} />{tab.label}</button>)}</div>
            <fieldset disabled={isBackendRendering} className="inspector-body">
            {inspectorTab === 'content' && <><div className="editor-intro"><span className="soft-icon"><mode.icon size={19} /></span><div><h3>{mode.name}</h3><p>{mode.description}</p></div></div>
              {activeMode === 'lessons' && <LessonPicker selectedKey={selectedLesson.key} onSelect={setSelectedLesson} category={lessonCategory} setCategory={setLessonCategory} search={lessonSearch} setSearch={setLessonSearch} />}
              {activeMode === 'quran' && <><label className="field"><span>Choose a Surah</span><select aria-label="Choose a Surah" value={selectedSurah?.number || ''} onChange={event => setSelectedSurah(surahs.find(surah => surah.number === Number(event.target.value)))}><option value="" disabled>{surahs.length ? 'Choose a Surah' : 'Loading Surahs…'}</option>{surahs.map(surah => <option key={surah.number} value={surah.number}>{surah.number}. {surah.englishName} · {surah.numberOfAyahs} verses</option>)}</select></label><div className="verse-note"><BookOpen size={17} /><p>The complete Surah, in Arabic with its English meaning.</p></div></>}
              {activeMode === 'reflection' && <><label className="field"><span>What’s on your heart?</span><textarea rows={4} value={reflectionPrompt} onChange={event => setReflectionPrompt(event.target.value)} placeholder="A thought, a feeling, a little reminder…" /></label><button className="button button-primary button-full" onClick={() => {
                      const pack = buildPtpReflectionPackage(reflectionPrompt);
                      setReflectionQuote(reflectionPrompt);
                      setReflectionTextLines(pack.lines);
                      setReflectionVoiceoverScript(pack.voiceover);
                      setShareStatus('Reflection updated. Your preview is ready.');
                    }}><WandSparkles size={16} />Shape this reflection</button><label className="field" style={{
                      marginTop: 18
                    }}><span>On-screen text</span><textarea rows={7} value={reflectionTextLines.join('\n')} onChange={event => setReflectionTextLines(event.target.value.split('\n'))} /></label><details className="details-card"><summary>Voiceover script<ChevronDown size={14} /></summary><textarea aria-label="Voiceover script" rows={5} value={reflectionVoiceoverScript} onChange={event => setReflectionVoiceoverScript(event.target.value)} /><button className="button button-secondary button-small" onClick={previewVoiceover}><AudioLines size={14} />Listen to script</button><p className="help-copy">Voice preview only. Your export includes ambient audio.</p></details></>}
              {activeMode === 'nature' && <div className="nature-note"><Leaf size={28} /><h3>A quiet escape.</h3><p>A long, calm scenery video with a natural soundtrack. Choose the length, the sound and a scene.</p><label className="field"><span>Video length</span><select aria-label="Nature video length" value={natureDuration} onChange={event => setNatureDuration(Number(event.target.value))}>{NATURE_LENGTH_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field"><span>Soundtrack</span><select aria-label="Nature soundtrack" value={natureSound} onChange={event => setNatureSound(event.target.value)}>{NATURE_SOUND_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field volume-field"><span>Sound volume<small>{natureVolume}%</small></span><input type="range" min="0" max="100" step="5" aria-label="Nature sound volume" value={natureVolume} onChange={event => setNatureVolume(Number(event.target.value))} /></label><p className={`nature-size ${tooLong ? 'too-long' : ''}`} role="status">{tooLong ? `This ${capacity?.phone ? 'phone' : 'browser'} can make up to about ${Math.max(1, Math.floor(longestNature / 60))} minutes at ${effectiveSize}. Pick a shorter length${effectiveSize !== '720p' ? ' or 720p' : ''}.` : `About ${sizeText(estimatedMB)} at ${effectiveSize}. The scene loops with a soft fade, so there is no jump.`}</p>{natureDuration > 60 && <p className="help-copy">{renderEngine === 'browser' && !exportSupport.fast ? 'This browser records in real time, so a ' + NATURE_LENGTH_OPTIONS.find(([value]) => value === natureDuration)?.[1] + ' video takes that long. Chrome or Edge render it much faster.' : 'Long videos render quickly by repeating the scene loop.'} Videos over 70 MB download in full but must be uploaded through the platform’s own site.</p>}<button className="button button-secondary" onClick={() => setInspectorTab('scene')}>Choose your scenery<ArrowRight size={15} /></button></div>}
              {loadError && ['quran', 'lessons'].includes(activeMode) && <div className="inline-error" role="alert"><p>{loadError}</p><button onClick={() => setLoadVersion(value => value + 1)}><RefreshCw size={14} />Try again</button></div>}
            </>}
            {inspectorTab === 'voice' && <><p className="help-copy voice-intro">Who recites, and the language the meaning is shown in.</p>
              {['quran', 'lessons'].includes(activeMode) && <div className="reciter-settings"><label className="field"><span><AudioLines size={14} />Recitation</span><select aria-label="Reciter" value={selectedReciter} onChange={event => setSelectedReciter(event.target.value)}>{Object.entries(RECITERS_METADATA).map(([key, reciter]) => <option key={key} value={key}>{reciter.name.replace('Sheikh ', '')}</option>)}</select></label><label className="field"><span>Playback speed</span><select aria-label="Playback speed" value={processingSpeed} onChange={event => setProcessingSpeed(Number(event.target.value))}><option value={1}>1× Original</option><option value={1.5}>1.5× Faster</option><option value={2}>2× Faster</option></select></label><p className="help-copy">Speed also applies to your exported video.</p></div>}{['quran', 'lessons'].includes(activeMode) && <div className="under-sound"><label className="autopost-option"><span><strong>Nature sound under the recitation</strong><small>Off unless you turn it on. Kept quiet under the voice.</small></span><input type="checkbox" aria-label="Nature sound under the recitation" checked={natureUnder} onChange={event => setNatureUnder(event.target.checked)} /><span className="switch-track" /></label>{natureUnder && <><label className="field"><span>Sound</span><select aria-label="Sound under the recitation" value={natureSound} onChange={event => setNatureSound(event.target.value)}>{NATURE_SOUND_OPTIONS.filter(([value]) => value !== 'silent').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field volume-field"><span>Volume<small>{natureVolume}%</small></span><input type="range" min="0" max="100" step="5" aria-label="Nature sound volume" value={natureVolume} onChange={event => setNatureVolume(Number(event.target.value))} /></label>{!fastExport && <small className="help-copy">This browser records in real time, so the exported video has the recitation only.</small>}</>}</div>}
              <span className="field-label">Meaning shown in</span>
              <div className="meaning-options" role="radiogroup" aria-label="Meaning language">{meaningOptions.map(item => <button type="button" role="radio" aria-checked={meaningLanguage === item.id} key={item.id} className={meaningLanguage === item.id ? 'active' : ''} onClick={() => setMeaningLanguage(item.id)}><strong>{item.native}</strong><small>{item.translator} · {item.source}{item.version ? ` v${item.version}` : ''}</small>{meaningLanguage === item.id && <i><Check size={12} /></i>}</button>)}</div>
              <p className="help-copy meaning-note">The recitation is always the Arabic, by the reciter you choose. The meaning appears on screen in your language; there is no spoken meaning in the video.</p>
            </>}
            {inspectorTab === 'scene' && <><div className="editor-intro"><span className="soft-icon"><ImagePlus size={19} /></span><div><h3>Background</h3><p>Choose a scene. If one will not load, a backup clip is used.</p></div></div><div className="small-tabs">{['presets', 'search', 'upload'].map(tab => <button key={tab} className={bgTab === tab ? 'active' : ''} onClick={() => setBgTab(tab)}>{tab === 'presets' ? 'Curated' : tab === 'search' ? 'Search' : 'Upload'}</button>)}</div>
              {backgroundStatus === 'loading' && selectedVideoUrl !== 'gradient' && <div className="selection-note"><LoaderCircle size={15} className="spin" />Loading this scene…</div>}
              {backgroundStatus === 'failed' && <div className="inline-error" role="alert"><p>This scene and its backups would not load. Choose another, or use Studio gradient.</p></div>}
              {bgTab === 'presets' && <><button className={`button button-secondary button-full ${selectedVideoUrl==='gradient'?'gradient-selected':''}`} onClick={()=>setSelectedVideoUrl('gradient')}><Leaf size={16}/>Studio gradient {selectedVideoUrl==='gradient'&&<Check size={14}/>}</button><label className="field"><span>Collection</span><select aria-label="Scene collection" value={bgCategory} onChange={event => setBgCategory(event.target.value)}><option value="all">All scenery</option>{[...new Set(PRESET_VIDEOS.map(video => video.category))].map(category => <option key={category} value={category}>{titleCase(category)}</option>)}</select></label><div className="scene-grid">{filteredPresets.map((video, index) => <button className={`scene-tile tone-${index % 4} ${video.videoUrl === selectedVideoUrl ? 'selected' : ''}`} title={`${video.title} · ${video.provider}`} aria-label={`Use ${video.title}`} key={video.id} onClick={() => setSelectedVideoUrl(video.videoUrl)}><img src={video.thumb} alt="" loading="lazy" onError={event => {
                          event.currentTarget.style.display = 'none';
                        }} /><span className="scene-shade" /><span>{video.title}</span>{video.videoUrl === selectedVideoUrl && <i><Check size={12} /></i>}</button>)}</div><p className="help-copy">Free clips from Pexels and Mixkit.</p></>}
              {bgTab === 'search' && <><label className="field"><span>Find a scene</span><input aria-label="Search scenes" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Ocean, forest, rain…" onKeyDown={event => {
                        if (event.key === 'Enter') runBackgroundSearch();
                      }} /></label><button className="button button-secondary button-full" disabled={searching} onClick={runBackgroundSearch}>{searching ? <LoaderCircle className="spin" size={15} /> : <Search size={15} />}Search</button><div className="scene-grid">{searchResults.map(video => <button className={`scene-tile ${video.sources[0] === selectedVideoUrl ? 'selected' : ''}`} title={`${video.title} · ${video.provider}`} aria-label={`Use ${video.provider} scene ${video.title}`} key={`${video.provider}-${video.id}`} onClick={() => setSelectedVideoUrl(video.sources[0])}>{video.thumb && <img src={video.thumb} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} />}<span className="scene-shade" /><span>{video.provider}</span>{video.sources[0] === selectedVideoUrl && <i><Check size={12} /></i>}</button>)}</div>
                <details className="details-card" open={!SEARCH_PROVIDERS.some(provider => searchKeys[provider.id])}><summary>Search keys<ChevronDown size={14} /></summary><p className="help-copy">NASA’s library and Wikimedia Commons are searched with no key. Pixabay gives a free key for many more clips (Pexels has paused new keys). Add one or more; they stay in this browser.</p>{SEARCH_PROVIDERS.map(provider => <label className="field" key={provider.id}><span>{provider.name} key <a href={provider.keyUrl} target="_blank" rel="noreferrer">Get a key<ExternalLink size={11} /></a></span><input type="password" autoComplete="off" aria-label={`${provider.name} key`} placeholder="Paste your key" value={searchKeys[provider.id] || ''} onChange={event => updateSearchKey(provider.id, event.target.value)} /><small className="help-copy">{provider.note}</small></label>)}</details>
                <p className="help-copy">Videos from <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Pexels</a>, <a href="https://pixabay.com" target="_blank" rel="noreferrer">Pixabay</a>, <a href="https://images.nasa.gov" target="_blank" rel="noreferrer">NASA</a> (no NASA endorsement implied) and <a href="https://commons.wikimedia.org" target="_blank" rel="noreferrer">Wikimedia Commons</a> (public domain and CC0 only).</p></>}
              {bgTab === 'upload' && <label className="upload-zone" htmlFor="customVideoUpload" onDragOver={event => event.preventDefault()} onDrop={event => {
                    event.preventDefault();
                    chooseBackground(event.dataTransfer.files[0]);
                  }}><Upload size={28} /><strong>Bring your own scenery</strong><span>Drop a video here, or browse files</span><small>MP4 or WebM · up to 70 MB</small><input id="customVideoUpload" aria-label="Upload background video" type="file" accept="video/mp4,video/webm" onChange={event => {
                      chooseBackground(event.target.files[0]);
                      event.target.value = '';
                    }} /></label>}
              {selectedVideoUrl.startsWith('blob:') && <div className="selection-note"><Check size={15} />Your uploaded background is selected.</div>}
            </>}
            {inspectorTab === 'style' && <><div className="editor-intro"><span className="soft-icon"><Type size={19} /></span><div><h3>Style</h3><p>Text size and your logo.</p></div></div><span className="field-label">Typography preset</span><div className="font-presets">{['compact', 'normal', 'large', 'cinematic'].map(preset => <button className={fontPreset === preset ? 'active' : ''} key={preset} onClick={() => applyFontPreset(preset)}><span>Aa</span>{preset}</button>)}</div>{activeMode === 'reflection' ? <label className="field slider-field"><span>Reflection text<small>{reflectionFontSize}px</small></span><input type="range" min={16} max={54} value={reflectionFontSize} onChange={event => setReflectionFontSize(Number(event.target.value))} /></label> : <><label className="field slider-field"><span>Arabic text<small>{arabicFontScale.toFixed(2)}×</small></span><input type="range" min={0.65} max={1.65} step={0.05} value={arabicFontScale} onChange={event => setArabicFontScale(Number(event.target.value))} /></label><label className="field slider-field"><span>Translation<small>{translationFontScale.toFixed(2)}×</small></span><input type="range" min={0.65} max={1.65} step={0.05} value={translationFontScale} onChange={event => setTranslationFontScale(Number(event.target.value))} /></label></>}
              <div className="section-divider" /><span className="field-label">Your channel logo</span><label className="upload-zone logo-zone" htmlFor="logoUploadInput">{logoUrl ? <img src={logoUrl} alt="Channel logo" /> : <ImagePlus size={25} />}<strong>{logoUrl ? 'Replace your logo' : 'Add your signature'}</strong><span>PNG, JPG or WebP · up to 5 MB</span><input id="logoUploadInput" aria-label="Upload channel logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
                      chooseLogo(event.target.files[0]);
                      event.target.value = '';
                    }} /></label>{logoUrl && <button className="text-button" onClick={() => setLogoUrl('')}>Remove logo</button>}<p className="help-copy">Your logo appears in the bottom-right corner of the video.</p>
            </>}
            </fieldset>
          </section>
          <section className="preview-column"><div className="surface preview-panel"><div className="preview-heading"><div><span className="eyebrow">{`STEP ${stepNumber('style')} · STYLE`}</span><h2>{projectTitle}</h2></div><span className="live-label"><span />Live preview</span></div><div className="preview-tools"><span><Monitor size={14} />{exportLabel.dims}<i />{exportLabel.name}</span><div className="ratio-switch" aria-label="Video aspect ratio"><button className={aspectRatio === '9:16' ? 'active' : ''} aria-label="9:16 portrait" disabled={isBackendRendering} onClick={() => setAspectRatio('9:16')}><Smartphone size={13} />9:16</button><button className={aspectRatio === '16:9' ? 'active' : ''} aria-label="16:9 landscape" disabled={isBackendRendering} onClick={() => setAspectRatio('16:9')}><Monitor size={14} />16:9</button><button aria-label="Expand preview" onClick={() => stageRef.current.requestFullscreen?.().catch(() => setShareStatus('Full-screen preview is unavailable in this browser.'))}><Maximize2 size={13} /></button></div></div>
            <div ref={stageRef} className={`preview-stage ${aspectRatio === '9:16' ? 'portrait' : 'landscape'}`}><div className="preview-frame" style={{
                    aspectRatio: aspectRatio === '9:16' ? '9 / 16' : '16 / 9'
                  }}><video ref={videoRef} muted playsInline loop autoPlay crossOrigin="anonymous" /><canvas ref={canvasRef} width={aspectRatio === '9:16' ? 1080 : 1920} height={aspectRatio === '9:16' ? 1920 : 1080} aria-label="Video preview" /><audio ref={audioRefA} crossOrigin="anonymous" preload="auto" /><audio ref={audioRefB} crossOrigin="anonymous" preload="auto" /></div>{isBackendRendering && <div className="render-overlay"><LoaderCircle size={30} className="spin" /><strong>{renderPhase}</strong>{renderEngine==='browser'&&renderProgress>0&&<span className="render-progress" role="progressbar" aria-label="Export progress" aria-valuenow={Math.round(renderProgress*100)} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${Math.round(renderProgress*100)}%`}} /></span>}<span>{renderEngine!=='browser'?'Rendering on your processing service.':/^Recording/.test(renderPhase)?'Recording in real time. Keep this tab open.':'Rendering faster than real time. You can switch tabs.'}</span></div>}</div>
            <div className="preview-transport"><button className={`play-button ${isPlaying ? 'playing' : ''}`} disabled={isBackendRendering} onClick={() => isPlaying ? stopPlayback() : startPlaybackOrRecording(false)} aria-label={isPlaying ? 'Pause preview' : previewLabel}>{isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><div className="transport-copy"><strong>{isPlaying ? 'Playing preview' : 'Preview'}</strong><span>{['nature', 'reflection'].includes(activeMode) ? '15-second ambient short' : `${ayahData.length} verses · ${processingSpeed}× playback`}</span></div><button className="icon-button stop-button" aria-label="Stop" onClick={stopPlayback}><Square size={15} /></button><span className="format-tag">{aspectRatio === '9:16' ? 'PORTRAIT' : 'LANDSCAPE'}</span></div><div className="playback-track"><span style={{
                    width: isPlaying && ayahData.length && !['nature', 'reflection'].includes(activeMode) ? `${(currentAyahIndex + 1) / ayahData.length * 100}%` : '0%'
                  }} /></div><div className="preview-status" role="status">{isBackendRendering ? <LoaderCircle size={13} className="spin" /> : <span className={`status-dot ${loadError && ['quran', 'lessons'].includes(activeMode) ? 'warning' : ''}`} />}<span>{statusText}</span></div>
          </div>
          <div className="surface caption-panel"><div className="section-heading"><div><span className="eyebrow">CAPTIONS</span><h2>Title and description</h2></div><button className="icon-button" aria-label="Copy publication captions" onClick={() => copyToClipboard(`${captured.title}\n\n${captured.description}\n\n${captured.hashtags.join(' ')}`, 'publication')}>{copiedField==='publication'?<Check size={16} />:<Copy size={16} />}</button></div>
          <div className="copy-row" role="group" aria-label="Copy captions">{[['title','title',captured.title],['description','description',captured.description],['hashtags','hashtags',(captured.hashtags||[]).join(' ')]].map(([id,label,text])=><button key={id} type="button" className="text-button copy-chip" onClick={()=>copyToClipboard(text,'field-'+id)}>{copiedField==='field-'+id?<Check size={13} />:<Copy size={13} />}<span>{copiedField==='field-'+id?'Copied':'Copy '+label}</span></button>)}</div>{completedAsset ? <><div className="caption-context"><CheckCheck size={14} /><span>Captions for <strong>{MODES.find(item => item.id === completedAsset.mode)?.short}</strong> · your completed export</span></div><label className="field"><span>Title<small>{completedAsset.metadata.title.length}/100</small></span><input aria-label="Publication title" maxLength={100} disabled={assetLocked || isPublishing} value={completedAsset.metadata.title} onChange={event => updateCaption('title', event.target.value)} /></label><label className="field"><span>Description</span><textarea aria-label="Publication description" rows={3} maxLength={4500} disabled={assetLocked || isPublishing} value={completedAsset.metadata.description} onChange={event => updateCaption('description', event.target.value)} /></label><label className="field"><span>Hashtags</span><input aria-label="Publication hashtags" disabled={assetLocked || isPublishing} value={completedAsset.metadata.hashtags.join(' ')} onChange={event => updateCaption('hashtags', event.target.value.split(/\s+/).filter(Boolean))} /></label>{assetLocked && <p className="help-copy">These captions belong to an uploaded video. Create a new export for a new post.</p>}</> : <><p className="caption-draft-title">{captionsKit.title}</p><p className="caption-draft-description">{captionsKit.description.split('\n').slice(0, 2).join(' ')}</p><div className="tag-list">{captionsKit.hashtags.slice(0, 5).map(tag => <span key={tag}>{tag}</span>)}</div><p className="help-copy">Export your video to review and edit its publishing details.</p></>}</div>
          </section>
          <aside className="export-column"><section className="surface export-panel"><div className="section-heading"><div><span className="eyebrow">{`STEP ${stepNumber('export')} · EXPORT & SHARE`}</span><h2>Make your video</h2></div></div><div className="export-specs"><div><span>Quality</span><strong>{exportLabel.short} <span className="tiny-tag">{exportLabel.name}</span></strong></div><div><span>Format</span><strong>{outputFormat} <small>{outputFormat==='MP4'?'H.264':'VP8'}</small></strong></div><div><span>Frame</span><strong>{aspectRatio} <small>{aspectRatio === '9:16' ? 'Portrait' : 'Landscape'}</small></strong></div><div><span>Audio</span><strong>{['nature', 'reflection'].includes(activeMode) ? 'Ambient' : 'Recitation'}<AudioLines size={13} /></strong></div></div><label className="field render-engine"><span>Create video with</span><select aria-label="Render engine" value={renderEngine} disabled={isBackendRendering} onChange={event=>setRenderEngine(event.target.value)}><option value="browser">This browser · no server needed</option><option value="service" disabled={!serviceState.connected}>{serviceState.connected?'Processing service · MP4':'Processing service · not set up'}</option></select></label>{renderEngine==='browser'&&<label className="field render-engine"><span>Video size</span><select aria-label="Export size" value={effectiveSize} disabled={isBackendRendering} onChange={event=>setExportSize(event.target.value)}>{EXPORT_SIZES.map(([value,label])=>{const available=value==='1080p'||(exportSupport.fast&&exportSupport.sizes[value]);return <option key={value} value={value} disabled={!available}>{value} · {label}{available?'':' (not supported here)'}</option>;})}</select>{effectiveSize==='720p'&&<small className="help-copy">720p is the quickest to create and the smallest file. Pick 1080p for the sharpest picture.</small>}{exportSize==='2160p'&&<small className="help-copy">4K files are large and take about four times longer than 1080p.</small>}</label>}{renderEngine==='browser'&&exportSupport.checked&&<div className={`export-mode ${fastExport?'fast':'slow'}`} role="note">{fastExport?<Zap size={16}/>:<Hourglass size={16}/>}<div><strong>{fastExport?'Fast export':'Real-time recording'}</strong><span>{fastExport?`Builds the file directly${exportSupport.hardware?.[effectiveSize]?' with this device\u2019s video chip':''}. Usually a few seconds a minute of video.`:(exportSupport.reason||'Real-time recording is switched on for this browser.')+' A one-minute video takes about a minute.'}</span></div></div>}{renderEngine==='browser'&&<p className={`export-estimate ${tooLong?'too-long':''}`}>{tooLong?`Too long for this ${capacity?.phone?'phone':'browser'}: up to about ${Math.max(1,Math.floor(longestNature/60))} minutes at ${effectiveSize}.`:`About ${sizeText(estimatedMB)} · ${formatClock(estimatedSeconds)} long`}</p>}<button className="button button-primary button-full export-action" disabled={!canExport} onClick={handleBackendVideoRender}>{isBackendRendering ? <LoaderCircle size={17} className="spin" /> : <Download size={17} />}<span>{isBackendRendering ? 'Creating your video…' : 'Export video'}</span>{!isBackendRendering && <ArrowRight size={15} />}</button>{isBackendRendering && <button className="text-button button-full" onClick={stopPlayback}>Cancel export</button>}
            {completedAsset && <div className="result-card" ref={resultRef}>
              <div className="result-heading"><span className="completed-icon"><Check size={17} /></span><div><strong>Your video is ready</strong><small>{MODES.find(item => item.id === completedAsset.mode)?.short} · {completedAsset.aspectRatio} · {(completedAsset.file.size / 1024 / 1024).toFixed(1)} MB</small></div></div>
              {downloadUrl && <video className={`result-video ${completedAsset.aspectRatio === '9:16' ? 'portrait' : 'landscape'}`} src={downloadUrl} controls playsInline preload="metadata" aria-label="Finished video" />}
              <div className="caption-preview" aria-label="Caption for this video"><strong>{captured.title}</strong>{captured.description&&<details><summary>Description<ChevronDown size={14} /></summary><p>{captured.description}</p></details>}</div>
              <button className="button button-primary button-full share-action" onClick={handleNativeShare}><Share2 size={18} /><span>{canShareFile ? 'Share video' : 'Save video'}</span></button>
              <div className="result-actions"><a className="button button-secondary" href={downloadUrl} download={completedAsset.file.name || downloadFilename} aria-label="Download full video"><ArrowDownToLine size={16} />Save to device</a><button className="button button-secondary" onClick={() => copyToClipboard(fullCaption(captured), 'result-caption')}>{copiedField === 'result-caption' ? <Check size={16} /> : <Copy size={16} />}{copiedField === 'result-caption' ? 'Copied' : 'Copy caption'}</button></div>
              <p className="help-copy share-hint">{canShareFile ? 'Share copies the caption and opens your phone\u2019s share menu. Save Video puts it in Photos; WhatsApp and YouTube take it straight away.' : 'This browser cannot share files, so Share saves the MP4 and copies the caption. Upload it from your downloads.'}</p>
              <div className="post-to-app"><strong>Posting to TikTok or Instagram?</strong><small className="help-copy">{isIPhone?'On iPhone they often don\u2019t appear in a web page\u2019s share menu. ':''}Save the video first, then tap the app: the caption is copied and the app opens, so pick the video and paste.</small><div className="app-share-row">{SHARE_APPS.filter(([id])=>id==='tiktok'||id==='instagram').map(([id,label])=><button key={id} type="button" className="button button-secondary app-share-button" onClick={()=>handleOpenInApp(id)}><PlatformMark id={id} />Open {label}</button>)}</div></div>
              {exportInfo && <p className="export-made" role="status">{exportInfo.engine === 'fast' ? <Zap size={13} /> : <Hourglass size={13} />}{exportInfo.engine === 'fast' ? `Made with fast export in ${formatClock(exportInfo.seconds)}${exportInfo.downloadSeconds >= 1 ? ` (${formatClock(exportInfo.downloadSeconds)} downloading, ${formatClock(exportInfo.buildSeconds)} building)` : ''}${exportInfo.encoder === 'software' ? ', without the video chip' : ''}.` : `Recorded in real time in ${formatClock(exportInfo.seconds)}. ${exportInfo.why}`}</p>}
              <details className="details-card app-share"><summary>Other apps<ChevronDown size={14} /></summary><div className="app-share-row">{SHARE_APPS.filter(([id])=>id!=='tiktok'&&id!=='instagram').map(([id,label])=><button key={id} type="button" className="button button-secondary app-share-button" onClick={()=>handleOpenInApp(id)}><PlatformMark id={id} />{label}</button>)}</div><small className="help-copy">Copies the caption for that app and opens it. Save the video first, then pick it there and paste the caption.</small></details>
            </div>}
            {DIRECT_POSTING&&<>            <div className="section-divider" />{!serviceState.connected&&serviceState.waking&&<p className="help-copy service-waking" role="status"><LoaderCircle size={13} className="spin"/>Waking up your free publishing server. This can take up to a minute after it has been idle.</p>}{!serviceState.connected&&!serviceState.waking&&<div className="service-connect-note"><p>YouTube posts straight from this page. For Facebook, Instagram and TikTok, use “Share video file” on your phone, or connect a publishing service.</p><button className="text-button" onClick={()=>{setServiceForm(serviceConfig());setShowServiceSettings(true);}}>Connect publishing service<ArrowRight size={13}/></button></div>}<div className="panel-subheading"><h3>Connected channels</h3><button className="icon-button" aria-label="Manage social accounts" onClick={() => setShowSocialModal(true)}><Plus size={17} /></button></div><div className="publish-channels">{socialChannels.map(channel => <div className="channel-row" key={channel.id}><PlatformMark id={channel.id} /><div><strong>{DISPLAY[channel.id]}</strong><small>{channel.connected ? channel.handle || 'Connected' : 'Not connected'}</small></div>{channel.connected ? <input type="checkbox" aria-label={`Publish to ${channel.name}`} checked={channel.autoPost} disabled={isPublishing} onChange={() => handleToggleAutoPost(channel.id)} /> : <button className="text-button" onClick={() => {
                      setShowSocialModal(true);
                      connect(channel);
                    }}>Connect</button>}</div>)}</div>
            {socialChannels.some(channel=>channel.id==='tiktok'&&channel.connected)&&<div className="tiktok-options">{tikTokCreator&&<p className="help-copy">Posting to {tikTokCreator.creator_nickname||'your TikTok account'} · Up to {tikTokCreator.max_video_post_duration_sec} seconds</p>}<label className="field"><span>TikTok visibility</span><select aria-label="TikTok visibility" value={tikTokSettings.privacy} onChange={event=>setTikTokSettings({...tikTokSettings,privacy:event.target.value})}><option value="" disabled>Choose who can view this video</option>{(tikTokCreator?.privacy_level_options||[]).map(privacy=><option value={privacy} key={privacy}>{({SELF_ONLY:'Only me',PUBLIC_TO_EVERYONE:'Everyone',MUTUAL_FOLLOW_FRIENDS:'Friends',FOLLOWER_OF_CREATOR:'Followers'})[privacy]||privacy}</option>)}</select></label>{[['disableComment','Allow comments','comment_disabled'],['disableDuet','Allow duets','duet_disabled'],['disableStitch','Allow stitch','stitch_disabled']].map(([key,label,restriction])=><label className="tiktok-interaction" key={key}><input type="checkbox" checked={!tikTokSettings[key]} disabled={!tikTokCreator||tikTokCreator[restriction]} onChange={event=>setTikTokSettings({...tikTokSettings,[key]:!event.target.checked})}/>{label}</label>)}</div>}<label className="autopost-option"><span><strong>Publish after export</strong><small>To your selected channels</small></span><input type="checkbox" aria-label="Automatically auto-post after export" checked={autoPostOnFinish} onChange={event => setAutoPostEnabled(event.target.checked)} /><span className="switch-track" /></label><button className="button button-secondary button-full" disabled={!completedAsset || !completedAsset.metadata.title.trim() || !pending.length || isBackendRendering || isPublishing} onClick={() => publishToConnectedAccounts()}>{isPublishing ? <LoaderCircle size={16} className="spin" /> : <Globe size={16} />}<span>{isPublishing ? 'Uploading your video…' : completedAsset&&Object.values(completedAsset.outcomes).some(outcome=>outcome.status==='processing')?'Refresh post status':'Publish video'}</span></button>{publishModalData && <button className="text-button button-full" onClick={() => setShowUploadDialog(true)}>{isPublishing ? 'View upload progress' : 'View upload results'}</button>}<p className="help-copy publish-help">{completedAsset ? 'Publish details stay with this export, even if you change the editor.' : 'Create a video, then choose where to share it.'}</p></>}
          </section><div className="manual-links"><span>Prefer to upload yourself?</span><a href="https://www.tiktok.com/creator-center/upload" target="_blank" rel="noopener noreferrer">TikTok<ArrowUpRight size={12} /></a><a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Instagram<ArrowUpRight size={12} /></a></div></aside>
        </div>
        <div className="step-bar" role="navigation" aria-label="Step navigation">{stepIndex > 0 && <button className="button button-secondary step-back" onClick={() => goToStep(STEPS[stepIndex - 1][0])} aria-label="Previous step"><ArrowLeft size={17} /></button>}<div className="step-bar-copy"><small>Step {stepIndex + 1} of {STEPS.length}</small><strong>{selectionLabel}</strong></div>{step === 'pick' && (hasVoice ? <button className="button button-primary step-next" onClick={() => goToStep('voice')}>Reciter<ArrowRight size={16} /></button> : <button className="button button-primary step-next" onClick={() => goToStep('style')}>Style<ArrowRight size={16} /></button>)}{step === 'voice' && <button className="button button-primary step-next" onClick={() => goToStep('style')}>Style<ArrowRight size={16} /></button>}{step === 'style' && <button className="button button-primary step-next" onClick={() => goToStep('export')}>Export<ArrowRight size={16} /></button>}{step === 'export' && (completedAsset && !isBackendRendering ? <button className="button button-primary step-next" onClick={handleNativeShare}><Share2 size={16} />{canShareFile ? 'Share' : 'Save'}</button> : <button className="button button-primary step-next" disabled={!canExport} onClick={handleBackendVideoRender}>{isBackendRendering ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}{isBackendRendering ? `${Math.round((renderProgress || 0) * 100)}%` : 'Export'}</button>)}</div>
        <footer className="studio-footer"><span><img className="footer-logo" src={quranStudioMark} alt="" aria-hidden="true" />Quran Studio</span><span className="proease-mark"><img className="proease-mark-badge" src={proeaseLabsMark} alt="" aria-hidden="true" /><span>A proud product of <b>ProEase Labs</b><sup>™</sup></span></span><button onClick={() => setShowHelp(true)}>Help<ArrowUpRight size={12} /></button><div className="proease-links"><a className="proease-visit" href={PROEASE_LABS_HOME} target="_blank" rel="noopener noreferrer"><img src={proeaseLabsMark} alt="" aria-hidden="true" /><span><strong>Visit ProEase Labs</strong><small>Click here to view the ProEase Labs homepage and discover more</small></span><ArrowUpRight size={14} /></a><a className="proease-whatsapp" href={PROEASE_LABS_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} />WhatsApp ProEase Labs</a></div><small className="text-credit">English meaning: Saheeh International, QuranEnc.com v1.1.2 · Arabic: The Noble Quran Encyclopedia</small></footer>
      </>}
      </div>
    </div>
    {showSocialModal && <Dialog title={connectingChannel ? 'Connect your account' : 'Your connected channels'} subtitle={connectingChannel ? 'A secure connection, a smoother way to share.' : 'Choose where your stories find their audience.'} onClose={() => {
      setShowSocialModal(false);
      setConnectingChannel(null);
      setAuthError('');
    }}>
      {authError && <div className="inline-error" role="alert">{authError}</div>}{connectingChannel ? <><button className="text-button back-link" onClick={() => {
          setConnectingChannel(null);
          setAuthError('');
        }}><ArrowLeft size={14} />All channels</button><div className="connection-provider"><PlatformMark id={connectingChannel.id} large /><div><h3>{DISPLAY[connectingChannel.id]}</h3><p>Connect the account you want to publish to.</p></div></div>{directPosting&&connectingChannel.id==='youtube'?<div className="direct-youtube"><p className="muted-copy">Post to YouTube straight from this page. Sign in with Google; no server needed.</p><label className="field"><span>Google OAuth client ID</span><input aria-label="Google OAuth client ID" autoComplete="off" value={youtubeForm.clientId} placeholder="1234-abcd.apps.googleusercontent.com" onChange={event=>setYoutubeForm({...youtubeForm,clientId:event.target.value})}/></label><label className="field"><span>Upload visibility</span><select aria-label="YouTube visibility" value={youtubeForm.privacy} onChange={event=>setYoutubeForm({...youtubeForm,privacy:event.target.value})}><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label><button className="button button-primary button-full" disabled={verifyingToken||!youtubeForm.clientId.trim()} onClick={()=>handleConnectYoutubeDirect(youtubeForm.clientId,youtubeForm.privacy)}>{verifyingToken?<LoaderCircle size={16} className="spin"/>:<ExternalLink size={16}/>}Sign in with Google</button><p className="help-copy">Google asks you to sign in again about once an hour, when you publish. Uploads have no 70 MB limit here.</p><details className="details-card" open={!youtubeForm.clientId}><summary>One-time Google setup<ChevronDown size={14}/></summary><ol className="help-copy setup-steps"><li>Open console.cloud.google.com and create a project.</li><li>APIs &amp; Services → Library: enable <strong>YouTube Data API v3</strong>.</li><li>OAuth consent screen: choose External, and add your own Google account as a test user.</li><li>Credentials → Create credentials → OAuth client ID → <strong>Web application</strong>. Under Authorized JavaScript origins, add <code>{location.origin}</code>.</li><li>Copy the client ID into the box above.</li></ol><p className="help-copy">Until Google audits your project, YouTube keeps videos uploaded this way private. Switch them to public in YouTube Studio, or apply for YouTube’s API audit.</p></details></div>:<><div className="small-tabs"><button className={authConnectingTab === 'token' ? 'active' : ''} onClick={() => setAuthConnectingTab('token')}>Access token</button><button className={authConnectingTab === 'oauth' ? 'active' : ''} onClick={() => setAuthConnectingTab('oauth')}>Sign in</button></div>
      {authConnectingTab === 'token' ? <form onSubmit={event => {
          event.preventDefault();
          handleVerifyAndSaveToken(connectingChannel.id, authForm.token, '', '', authForm.privacy, authForm.pageId);
        }}><label className="field"><span>{`${DISPLAY[connectingChannel.id]} access token`}</span><input type="password" autoComplete="off" value={authForm.token} onChange={event => setAuthForm({
              ...authForm,
              token: event.target.value
            })} placeholder="Paste your access token" /></label>{['facebook','instagram'].includes(connectingChannel.id) && <label className="field"><span>{connectingChannel.id==='instagram'?'Instagram professional account ID':'Facebook Page ID'}</span><input value={authForm.pageId} onChange={event => setAuthForm({
              ...authForm,
              pageId: event.target.value
            })} placeholder="Your Page ID" /></label>}<label className="field"><span>Upload visibility</span><select value={authForm.privacy} onChange={event => setAuthForm({
              ...authForm,
              privacy: event.target.value
            })}><option value="public">Public</option><option value="private">{connectingChannel.id === 'facebook' ? 'Save as draft' : 'Private'}</option>{connectingChannel.id === 'youtube' && <option value="unlisted">Unlisted</option>}</select></label><p className="help-copy">{connectingChannel.id === 'youtube' ? 'Use an OAuth token with YouTube upload permission. API keys cannot upload videos.' : connectingChannel.id==='instagram'?'Use the access token for an Instagram professional account linked to your Page.':connectingChannel.id==='tiktok'?'Use a TikTok access token authorized for video.publish.':'Use a Page access token for the Page ID above.'}</p><button className="button button-primary button-full" disabled={verifyingToken}>{verifyingToken ? <LoaderCircle size={16} className="spin" /> : <ShieldCheck size={16} />}Verify & connect</button></form> : <><p className="muted-copy">Sign in on the platform’s own page to authorize your channel.</p><button className="button button-primary button-full" onClick={() => handleLaunchOAuthPopup(connectingChannel.id)}><ExternalLink size={16} />Continue to {connectingChannel.id==='tiktok'?'TikTok':connectingChannel.id === 'youtube' ? 'Google' : 'Facebook'}</button><details className="details-card"><summary>Connection setup<ChevronDown size={14} /></summary><p className="help-copy">Register this redirect URL with your provider and configure the app credentials on the server.</p>{serviceState.connected&&authStatusInfo.callbackUrl?<><code className="callback-url">{authStatusInfo.callbackUrl}</code><button className="text-button" onClick={() => copyToClipboard(authStatusInfo.callbackUrl, 'callback')}>Copy redirect URL</button></>:<p className="help-copy">Connect the publishing service to get its correct OAuth redirect URL.</p>}</details></>}</>}</> : <><div className="account-list">{socialChannels.map(channel => <div className="account-card" key={channel.id}><PlatformMark id={channel.id} /><div><strong>{channel.name}</strong><small>{channel.connected ? `${channel.accountName} · Connected` : 'Ready to connect'}</small></div>{channel.connected ? <button className="text-button" onClick={() => handleDisconnectSocial(channel.id)}>Disconnect</button> : <button className="button button-secondary button-small" onClick={() => connect(channel)}>Connect account</button>}</div>)}</div><p className="help-copy"><ShieldCheck size={13} />{directPosting?'YouTube signs in on this device only. Facebook, Instagram and TikTok need a publishing server; on your phone, use “Share video file” to post to their apps.':'Credentials stay on the server. You can disconnect at any time.'}</p></>}
    </Dialog>}
    {publishModalData && showUploadDialog && <Dialog title={publishModalData.isPublishing ? 'Your story is on its way.' : 'Your upload, at a glance.'} subtitle={publishModalData.videoTitle} onClose={() => setShowUploadDialog(false)}><div className="upload-results">{publishModalData.channels.map(channel => <div className={`upload-result ${channel.status}`} key={channel.id}><div className="result-heading"><PlatformMark id={channel.id} /><strong>{channel.name}</strong>{['preparing', 'uploading','processing'].includes(channel.status) ? <LoaderCircle size={18} className="spin" /> : channel.status === 'uploaded' ? <CheckCheck size={19} /> : <CircleHelp size={19} />}</div><p>{channel.stepMsg}</p>{channel.postUrl && <a href={channel.postUrl} target="_blank" rel="noopener noreferrer">{channel.status === 'uploaded' ? 'View upload' : 'Check platform'}<ArrowUpRight size={13} /></a>}</div>)}</div><button className="button button-secondary button-full" onClick={() => setShowUploadDialog(false)}>{publishModalData.isPublishing ? 'Minimize uploads' : 'Done'}</button><p className="help-copy">{publishModalData.isPublishing ? 'Uploads continue if you close this window.' : 'Only confirmed uploads are added to your publishing history.'}</p></Dialog>}
    {showAiModal && <Dialog title="A little creative direction." subtitle="A starting point for your next meaningful story." onClose={() => setShowAiModal(false)}>{(() => {
        const brief = activeMode === 'reflection' ? buildPtpReflectionPackage(reflectionQuote) : generateAIShortsScript(lessonWithQuote);
        return <><span className="neutral-pill">{activeMode === 'reflection' ? 'Reflection package' : 'Production brief'}</span><h3 className="brief-title">{brief.title}</h3><div className="brief-content">{activeMode === 'reflection' ? <><h4>On-screen reflection</h4><p>{brief.lines.join('\n')}</p><h4>Visual direction</h4><p>{brief.visualConcept}</p><h4>Voiceover inspiration</h4><p>{brief.voiceover}</p></> : <><h4>The idea</h4><p>{brief.coreMessage}</p><h4>Visual direction</h4><p>{brief.videoPrompt}</p><h4>Your opening</h4><p>{brief.hookScript}</p><h4>The reflection</h4><p>{brief.reflectionNotes}</p></>}</div><button className="button button-primary button-full" onClick={() => copyToClipboard(Object.entries(brief).map(([key, value]) => `${key}:\n${Array.isArray(value) ? value.join('\n') : value}`).join('\n\n'), 'brief')}><Copy size={16} />{copiedField === 'brief' ? 'Copied to clipboard' : 'Copy creative brief'}</button></>;
      })()}</Dialog>}
    {showServiceSettings&&<Dialog title="Connect your publishing service" subtitle="Create and download in your browser. Connect a service for secure account access and direct publishing." onClose={()=>setShowServiceSettings(false)}>{!serviceState.connected&&<div className="service-setup"><strong>Set up your publishing server</strong><p>The GitHub page runs your editor. A separate server uses your app credentials to connect and publish to your accounts.</p><ol><li>Deploy the prepared service from this repository.</li><li>Add your Google, Meta and TikTok credentials in the server’s environment settings.</li><li>Enter its HTTPS address and Studio access key below.</li></ol><a className="button button-secondary button-full" href="https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2FArvin8786%2FQuran-Video-Studio" target="_blank" rel="noopener noreferrer">Deploy on Render<ExternalLink size={15}/></a><p className="help-copy">The prepared setup uses Render’s free plan. It sleeps when idle and takes up to a minute to wake; your connected accounts are restored automatically after it restarts. <a href="https://github.com/Arvin8786/Quran-Video-Studio#connect-a-publishing-service" target="_blank" rel="noopener noreferrer">Read setup instructions</a>.</p></div>}<label className="field"><span>Service URL</span><input type="url" aria-label="Service URL" placeholder="https://your-studio.onrender.com" value={serviceForm.base} onChange={event=>setServiceForm({...serviceForm,base:event.target.value})}/></label><GoogleSignIn base={serviceForm.base} onError={setServiceError} onSignedIn={({token,email})=>{try{saveServiceConfig(serviceForm.base,token,serviceForm.remember!==false);setServiceError('');setShareStatus(`Signed in as ${email}. Checking publishing service…`);}catch(error){setServiceError(error.message);}}}/><label className="field"><span>Studio access key</span><input type="password" autoComplete="off" aria-label="Studio access key" value={serviceForm.key} onChange={event=>setServiceForm({...serviceForm,key:event.target.value})}/></label><label className="tiktok-interaction"><input type="checkbox" aria-label="Remember access key on this device" checked={serviceForm.remember!==false} onChange={event=>setServiceForm({...serviceForm,remember:event.target.checked})}/><span>Remember on this device</span></label><p className="help-copy">Use the access key from your service deployment. When remembered, it stays saved on this device so posting keeps working after you close the app. Untick it on a shared device. It is never included in the public GitHub site.</p><p className="help-copy">App version: {import.meta.env.VITE_APP_VERSION?.slice(0,7)||'local preview'}</p>{(serviceError||serviceState.error)&&<div className="inline-error">{serviceError||serviceState.error}</div>}{serviceState.connected&&<div className="selection-note"><Check size={15}/>Publishing service connected.</div>}<button className="button button-primary button-full" onClick={()=>{try{saveServiceConfig(serviceForm.base,serviceForm.key,serviceForm.remember!==false);setServiceError('');setShareStatus('Connection settings saved. Checking publishing service…');}catch(error){setServiceError(error.message);}}}>Save connection</button></Dialog>}
    {showAccount && account.user && <AccountDialog onClose={() => setShowAccount(false)} />}{showHelp && <Dialog title="Getting started" subtitle="Four steps from verse to video." onClose={() => setShowHelp(false)}><img className="help-logo" src={quranStudioLogo} alt="Quran Studio, a proud product of ProEase Labs" /><div className="guide-steps"><div><span>01</span><section><h3>Choose</h3><p>Pick a lesson, a full Surah, a reflection or a nature loop.</p></section></div><div><span>02</span><section><h3>Reciter and language</h3><p>Choose who recites, and whether the meaning shows in English or Tamil.</p></section></div><div><span>03</span><section><h3>Style</h3><p>Choose the scenery, the frame and the text size, and add your logo.</p></section></div><div><span>04</span><section><h3>Export and share</h3><p>Make the video on your phone, then save it or share it with the caption copied.</p></section></div></div><p className="help-copy">Texts: the Arabic Quran from The Noble Quran Encyclopedia (QuranEnc.com); the English meaning is Saheeh International from QuranEnc.com (version 1.1.2), with its footnote numbers hidden. Recitations from EveryAyah.com.</p><p className="help-copy">Recitation and preset scenery need an internet connection. Your own background videos can be uploaded in Scenery.</p></Dialog>}
  </div>;
}

// Page names for the sidebar choices. Kept at the end so the posting screens are found behind their switch first.
const PAGES = {
  studio: { crumb: 'Video studio', eyebrow: 'QURAN STUDIO', title: 'Create a video', text: 'Choose a passage, pick the reciter and language, style it, then share.' },
  poster: { crumb: 'Verse poster', eyebrow: 'VERSE POSTER', title: 'Make a verse poster', text: 'Pick a verse, choose a look, then share the picture.' },
  members: { crumb: 'Members', eyebrow: 'MEMBERS', title: 'Your members', text: 'Everyone who signed up, and who asked for news from ProEase Labs. Only you can see this page.' },
  hadith: { crumb: 'Hadith poster', eyebrow: 'HADITH POSTER', title: 'Make a hadith poster', text: 'Authentic hadith from Sahih al-Bukhari and Sahih Muslim, with the reference.' },
};
// The heading above the editor follows the part being edited.
const INSPECTOR_HEADINGS = {
  content: ['CHOOSE', 'What to recite'],
  voice: ['LISTEN', 'Reciter and language'],
  scene: ['STYLE', 'Background'],
  style: ['STYLE', 'Text and logo'],
};
