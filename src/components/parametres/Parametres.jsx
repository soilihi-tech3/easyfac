import React, { useState, useEffect } from 'react';
import { getParametres, updateParametres, getVoyages, getParametresCache, getVoyagesCache, API_URL, convertCurrency, resetAllData } from '../../data/store';
import { useApp } from '../../context/AppContext';
import {
  Save, Building2, Image, Settings2, FileText as FileIcon,
  Palette, AlertTriangle, Trash2, Sun, Moon, Upload,
  CheckCircle, MessageCircle
} from 'lucide-react';

const SectionCard = ({ Icon, title, iconColor = 'var(--brand)', children }) => (
  <div className="card">
    <div className="flex items-center gap-3" style={{ marginBottom: 22 }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: `color-mix(in srgb, ${iconColor} 15%, transparent)`,
        color: iconColor,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={18} strokeWidth={1.8} />
      </div>
      <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>{title}</h3>
    </div>
    {children}
  </div>
);

export default function Parametres() {
  const [params, setParams] = useState(() => getParametresCache() || null);
  const [voyages, setVoyages] = useState(() => getVoyagesCache() || []);
  const [loading, setLoading] = useState(() => !getParametresCache());
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [waStatus, setWaStatus] = useState({ status: 'LOADING', qr: null, phone: null });
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState(null);
  const [pairingLoading, setPairingLoading] = useState(false);
  const [connectMode, setConnectMode] = useState('qr'); // 'qr' | 'code'
  const { toast, refreshData, toggleTheme, isDark } = useApp();

  useEffect(() => {
    let interval;
    const fetchWaStatus = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/api/whatsapp/status`, {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });
        if (res.ok) {
          const data = await res.json();
          setWaStatus(data);
        }
      } catch (err) {
        console.error('Erreur WhatsApp status:', err);
      }
    };

    fetchWaStatus();
    // Fast real-time polling (1.5s) when initializing or waiting for QR code
    const isActivelyPairing = waStatus.status === 'INITIALIZING' || waStatus.status === 'QR_READY' || waStatus.status === 'SAVED_SESSION';
    interval = setInterval(fetchWaStatus, isActivelyPairing ? 1500 : 15000);
    return () => clearInterval(interval);
  }, [waStatus.status]);

  useEffect(() => {
    const load = async () => {
      if (!getParametresCache()) setLoading(true);
      try {
        const [p, allVoyages] = await Promise.all([getParametres(), getVoyages()]);
        setParams(p);
        setVoyages(allVoyages);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    load();
  }, []);

  const updateEnt  = (field, val) => setParams(p => ({ ...p, entreprise: { ...p.entreprise,  [field]: val } }));
  const updateConf = (field, val) => setParams(p => ({ ...p, config:     { ...p.config,      [field]: val } }));

  if (loading || !params) return <div className="page-enter" style={{ padding: 40, textAlign: 'center' }}>Chargement...</div>;

  const handleLogoUpload = (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setParams(p => ({ ...p, entreprise: { ...p.entreprise, [field]: ev.target.result } }));
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateParametres(params);
      await refreshData();
      toast('Paramètres sauvegardés avec succès');
    } catch (err) {
      toast('Erreur lors de la sauvegarde', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (window.confirm('⚠️ Êtes-vous sûr de vouloir réinitialiser l\'activité (factures, voyages, dépenses, épargnes, remboursements) ?\n\n- Vos CLIENTS seront CONSERVÉS.\n- Vos PARAMÈTRES seront CONSERVÉS.\n\nCette action supprimera toutes les factures, dépenses et voyages.')) {
      setResetting(true);
      try {
        toast('Réinitialisation en cours...', 'info');
        await resetAllData();
      } catch (err) {
        toast(err.message || 'Erreur lors de la réinitialisation des données', 'error');
        setResetting(false);
      }
    }
  };

  const handleWaLogout = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/whatsapp/logout`, { 
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        toast('Déconnecté de WhatsApp avec succès');
        setWaStatus({ status: 'DISCONNECTED', qr: null, phone: null });
      }
    } catch (err) {
      toast('Erreur lors de la déconnexion WhatsApp', 'error');
    }
  };

  const handleWaReconnect = async () => {
    setWaStatus({ status: 'INITIALIZING', qr: null, phone: null });
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/whatsapp/reconnect`, { 
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setWaStatus(data);
        toast('Génération du QR Code WhatsApp en cours...');
        setTimeout(async () => {
          try {
            const pollRes = await fetch(`${API_URL}/api/whatsapp/status`, {
              headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
            });
            if (pollRes.ok) {
              const pollData = await pollRes.json();
              setWaStatus(pollData);
            }
          } catch (e) {}
        }, 1200);
      }
    } catch (err) {
      toast('Erreur lors de la réinitialisation WhatsApp', 'error');
      setWaStatus({ status: 'DISCONNECTED', qr: null, phone: null });
    }
  };

  const handleRequestPairingCode = async (e) => {
    if (e) e.preventDefault();
    if (!pairingPhone) {
      toast('Veuillez entrer votre numéro de téléphone (avec l\'indicatif, ex: 2693345678 ou 33612345678)', 'warning');
      return;
    }
    setPairingLoading(true);
    setPairingCode(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/whatsapp/pairing-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ phoneNumber: pairingPhone })
      });
      const data = await res.json();
      if (res.ok && data.pairingCode) {
        setPairingCode(data.pairingCode);
        toast('Code d\'association généré avec succès !');
      } else {
        toast(data.error || 'Erreur lors de la génération du code', 'error');
      }
    } catch (err) {
      toast('Erreur lors de la demande du code d\'association', 'error');
    } finally {
      setPairingLoading(false);
    }
  };

  return (
    <div className="page-enter">
      <div className="sticky-top-section">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Paramètres</h1>
            <p className="page-subtitle">Configuration de votre application</p>
          </div>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving} style={{ opacity: saving ? 0.7 : 1 }}>
            <Save size={16} /> {saving ? 'Sauvegarde...' : 'Sauvegarder'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Infos Entreprise */}
        <SectionCard Icon={Building2} title="Informations de l'entreprise">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Nom de l'entreprise</label>
              <input className="form-input" value={params.entreprise?.nom || ''} onChange={e => updateEnt('nom', e.target.value)} placeholder="Transport Sénégal SARL" />
            </div>

            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" value={params.entreprise?.email || ''} onChange={e => updateEnt('email', e.target.value)} placeholder="contact@transport-sn.com" />
            </div>
            <div className="form-group">
              <label className="form-label">Site web</label>
              <input className="form-input" value={params.entreprise?.siteWeb || ''} onChange={e => updateEnt('siteWeb', e.target.value)} placeholder="www.transport-sn.com" />
            </div>

            {/* SÉNÉGAL */}
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-default)', marginTop: 12, paddingTop: 16 }}>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--brand)', marginBottom: 4 }}>1. Agence principale (Sénégal)</h4>
            </div>
            <div className="form-group">
              <label className="form-label">Ville / Lieu (Sénégal)</label>
              <input className="form-input" value={params.entreprise?.adresse || ''} onChange={e => updateEnt('adresse', e.target.value)} placeholder="Dakar, Sénégal" />
            </div>
            <div className="form-group">
              <label className="form-label">Rue (Sénégal)</label>
              <input className="form-input" value={params.entreprise?.rueSenegal || ''} onChange={e => updateEnt('rueSenegal', e.target.value)} placeholder="FANN HOCK ,Canal VI terminus 71" />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Sénégal 1</label>
              <input className="form-input" value={params.entreprise?.telephone1 || ''} onChange={e => updateEnt('telephone1', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Sénégal 2</label>
              <input className="form-input" value={params.entreprise?.telephone2 || ''} onChange={e => updateEnt('telephone2', e.target.value)} />
            </div>

            {/* COMORES */}
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-default)', marginTop: 12, paddingTop: 16 }}>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--brand)', marginBottom: 4 }}>2. Agence secondaire (Comores)</h4>
            </div>
            <div className="form-group">
              <label className="form-label">Ville / Lieu (Comores)</label>
              <input className="form-input" value={params.entreprise?.lieuComores || ''} onChange={e => updateEnt('lieuComores', e.target.value)} placeholder="Moroni, Comores" />
            </div>
            <div className="form-group">
              <label className="form-label">Rue (Comores)</label>
              <input className="form-input" value={params.entreprise?.rueComores || ''} onChange={e => updateEnt('rueComores', e.target.value)} placeholder="Moroni EGT t" />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Comores 1</label>
              <input className="form-input" value={params.entreprise?.telComores1 || ''} onChange={e => updateEnt('telComores1', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Comores 2</label>
              <input className="form-input" value={params.entreprise?.telComores2 || ''} onChange={e => updateEnt('telComores2', e.target.value)} />
            </div>

            {/* TROISIÈME ADRESSE */}
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-default)', marginTop: 12, paddingTop: 16 }}>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--brand)', marginBottom: 4 }}>3. Autre Adresse / 3ème Agence (Facultatif)</h4>
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Nom de l'agence / Libellé de l'adresse</label>
              <input className="form-input" value={params.entreprise?.nomAutre || ''} onChange={e => updateEnt('nomAutre', e.target.value)} placeholder="AUTRE ADRESSE, AGENCE SENEGAL 2, etc." />
            </div>
            <div className="form-group">
              <label className="form-label">Ville / Lieu (Autre)</label>
              <input className="form-input" value={params.entreprise?.lieuAutre || ''} onChange={e => updateEnt('lieuAutre', e.target.value)} placeholder="Mutsamudu, Anjouan" />
            </div>
            <div className="form-group">
              <label className="form-label">Rue (Autre)</label>
              <input className="form-input" value={params.entreprise?.rueAutre || ''} onChange={e => updateEnt('rueAutre', e.target.value)} placeholder="Quartier commercial" />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Autre 1</label>
              <input className="form-input" value={params.entreprise?.telAutre1 || ''} onChange={e => updateEnt('telAutre1', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Téléphone Autre 2</label>
              <input className="form-input" value={params.entreprise?.telAutre2 || ''} onChange={e => updateEnt('telAutre2', e.target.value)} />
            </div>
          </div>
        </SectionCard>

        {/* Logo & Documents */}
        <SectionCard Icon={Image} title="Logo & Documents" iconColor="var(--purple)">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 16 }}>
            {[
              { key: 'logo',      label: 'Logo entreprise' },
              { key: 'signature', label: 'Signature' },
              { key: 'cachet',    label: 'Cachet officiel' },
            ].map(item => (
              <div
                key={item.key}
                style={{
                  border: '2px dashed var(--border-default)',
                  borderRadius: 12, padding: 20, textAlign: 'center',
                  cursor: 'pointer', transition: 'all var(--transition)',
                  position: 'relative'
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.background = 'var(--brand-muted)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.background = ''; }}
                onClick={() => document.getElementById(`upload_${item.key}`).click()}
              >
                <input
                  id={`upload_${item.key}`}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={e => handleLogoUpload(e, item.key)}
                />
                {params.entreprise?.[item.key] && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Supprimer cet élément (${item.label}) ?`)) {
                        setParams(p => ({
                          ...p,
                          entreprise: {
                            ...p.entreprise,
                            [item.key]: ''
                          }
                        }));
                      }
                    }}
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      background: 'rgba(239, 68, 68, 0.1)',
                      color: 'var(--danger)',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                      transition: 'all 0.15s'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger)'; e.currentTarget.style.color = '#fff'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                    title="Supprimer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
                {params.entreprise?.[item.key] ? (
                  <img
                    src={params.entreprise[item.key]}
                    alt={item.label}
                    style={{ maxHeight: 72, maxWidth: '100%', objectFit: 'contain', marginBottom: 10 }}
                  />
                ) : (
                  <div style={{ marginBottom: 10 }}>
                    <Upload size={28} style={{ color: 'var(--text-muted)', margin: '0 auto' }} />
                  </div>
                )}
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>{item.label}</div>
                <div style={{ fontSize: 11, color: 'var(--brand)', marginTop: 4 }}>Cliquer pour uploader</div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Configuration */}
        <SectionCard Icon={Settings2} title="Configuration" iconColor="var(--warning)">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Prix par kg ({params.config?.devise || 'FCFA'})</label>
              <input className="form-input" type="number" value={params.config?.prixKg || 6000} onChange={e => updateConf('prixKg', parseFloat(e.target.value))} />
            </div>
            <div className="form-group">
              <label className="form-label">Devise</label>
              <select
                className="form-input form-select"
                value={params.config?.devise || 'FCFA'}
                onChange={e => {
                  const oldDevise = params.config?.devise || 'FCFA';
                  const newDevise = e.target.value;
                  let newPrixKg = params.config?.prixKg || 6000;
                  newPrixKg = Math.round(convertCurrency(newPrixKg, oldDevise, newDevise) * 100) / 100;
                  setParams(p => ({
                    ...p,
                    config: {
                      ...p.config,
                      devise: newDevise,
                      prixKg: newPrixKg
                    }
                  }));
                }}
              >
                <option value="FCFA">FCFA</option>
                <option value="EUR">EUR</option>
                <option value="KMF">KMF</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Format de numérotation</label>
              <input className="form-input" value={params.config?.formatNumero || 'Fac-{YEAR2}-{NUM2}'} onChange={e => updateConf('formatNumero', e.target.value)} />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                {'{'+'YEAR2'+'}'} = année (2 ch.) · {'{'+'NUM2'+'}'} = numéro (2 ch.) · {'{'+'YEAR'+'}'} = 4 ch. · {'{'+'NUM'+'}'} = 4 ch.
              </span>
            </div>
            <div className="form-group">
              <label className="form-label">Couleur principale (reçus)</label>
              <div className="flex gap-3 items-center">
                <input
                  type="color"
                  value={params.config?.couleurPrimaire || '#6366f1'}
                  onChange={e => updateConf('couleurPrimaire', e.target.value)}
                  style={{ width: 44, height: 44, borderRadius: 10, border: '1px solid var(--border-default)', cursor: 'pointer', background: 'none', padding: 2 }}
                />
                <input
                  className="form-input"
                  value={params.config?.couleurPrimaire || '#6366f1'}
                  onChange={e => updateConf('couleurPrimaire', e.target.value)}
                />
              </div>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 8 }}>
              <label className="form-label">Voyage actif par défaut (assignation automatique)</label>
              <select className="form-input form-select" value={params.config?.voyageDefautId || ''} onChange={e => updateConf('voyageDefautId', e.target.value)}>
                <option value="">Sélectionner un voyage actif par défaut...</option>
                {voyages.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.nom} ({new Date(v.dateDepart).toLocaleDateString('fr-FR')})
                  </option>
                ))}
              </select>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                Lorsqu'un voyage par défaut est choisi, il sera pré-sélectionné et verrouillé pour la création de factures et de dépenses.
              </span>
            </div>
          </div>
        </SectionCard>

        {/* WhatsApp & Rappels */}
        <SectionCard Icon={MessageCircle} title="WhatsApp & Rappels" iconColor="#25d366">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
            {/* Status Section */}
            <div style={{ padding: 16, border: '1px solid var(--border-default)', borderRadius: 8, background: 'var(--bg-surface)' }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>État de la connexion WhatsApp</h4>
              
              {waStatus.status === 'CONNECTED' ? (
                <div className="flex items-center justify-between">
                  <div>
                    <div style={{ color: '#25d366', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CheckCircle size={16} /> Connecté sur WhatsApp
                    </div>
                    {waStatus.phone && <div style={{ fontSize: 12, marginTop: 4, color: 'var(--text-muted)' }}>Compte : +{waStatus.phone}</div>}
                  </div>
                  <button className="btn btn-secondary" onClick={handleWaLogout}>Déconnecter</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0' }}>
                  <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--border-default)', paddingBottom: 10 }}>
                    <button 
                      type="button" 
                      className={`btn btn-sm ${connectMode === 'qr' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setConnectMode('qr')}
                      style={connectMode === 'qr' ? { background: '#25d366', borderColor: '#25d366', color: '#ffffff', fontWeight: 700 } : {}}
                    >
                      📱 Scan QR Code
                    </button>
                    <button 
                      type="button" 
                      className={`btn btn-sm ${connectMode === 'code' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setConnectMode('code')}
                      style={connectMode === 'code' ? { background: '#25d366', borderColor: '#25d366', color: '#ffffff', fontWeight: 700 } : {}}
                    >
                      🔢 Code d'association (Sans Caméra)
                    </button>
                  </div>

                  {connectMode === 'qr' ? (
                    waStatus.status === 'QR_READY' && waStatus.qr ? (
                      <div style={{ textAlign: 'center', padding: '10px 0' }}>
                        <div style={{ fontSize: 13, marginBottom: 12, color: 'var(--warning)', fontWeight: 600 }}>
                          📱 Scannez ce QR code avec l'application WhatsApp de votre téléphone :<br/>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Allez dans WhatsApp &gt; Réglages / Menu &gt; Appareils connectés &gt; Connecter un appareil</span>
                        </div>
                        <img src={waStatus.qr} alt="WhatsApp QR Code" style={{ maxWidth: 220, margin: '0 auto 14px auto', display: 'block', border: '3px solid var(--border-default)', borderRadius: 12, padding: 8, background: '#ffffff' }} />
                        <button className="btn btn-secondary btn-sm" onClick={handleWaReconnect} style={{ margin: '0 auto' }}>
                          🔄 Ré-générer un nouveau QR Code
                        </button>
                      </div>
                    ) : waStatus.status === 'INITIALIZING' ? (
                      <div style={{ textAlign: 'center', padding: '16px 0' }}>
                        <div style={{ fontSize: 13, color: 'var(--brand)', fontWeight: 700 }}>
                          ⏳ Initialisation du service WhatsApp en cours...
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4, marginBottom: 10 }}>
                          Le QR Code va s'afficher d'ici quelques secondes (veuillez patienter).
                        </div>
                        <button className="btn btn-secondary btn-sm" onClick={handleWaReconnect} style={{ margin: '0 auto' }}>
                          🔄 Forcer la re-génération du QR Code
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <div style={{ fontSize: 13, color: waStatus.status === 'ERROR' ? 'var(--danger, #ef4444)' : 'var(--warning)', fontWeight: 700 }}>
                            {waStatus.status === 'ERROR' ? 'Erreur lors de la génération du QR Code' : 'WhatsApp Non Connecté'}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            Cliquez pour générer le QR Code ou utilisez l'onglet Code d'association.
                          </div>
                        </div>
                        <button className="btn btn-primary" onClick={handleWaReconnect} style={{ background: '#25d366', borderColor: '#25d366', color: '#ffffff', fontWeight: 700 }}>
                          {waStatus.status === 'ERROR' ? '🔄 Réessayer de générer le QR Code' : '📲 Générer le QR Code'}
                        </button>
                      </div>
                    )
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        Entrez votre numéro WhatsApp (avec l'indicatif du pays sans le +, ex: <strong>2693345678</strong> ou <strong>33612345678</strong>) pour générer un <strong>code d'association à 8 chiffres</strong>.
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <input 
                          type="text" 
                          className="form-input" 
                          placeholder="Ex: 2693345678" 
                          value={pairingPhone}
                          onChange={e => setPairingPhone(e.target.value)}
                          style={{ maxWidth: 220, padding: '8px 12px' }}
                        />
                        <button 
                          className="btn btn-primary" 
                          onClick={handleRequestPairingCode}
                          disabled={pairingLoading}
                          style={{ background: '#25d366', borderColor: '#25d366', color: '#fff', fontWeight: 700 }}
                        >
                          {pairingLoading ? '⏳ Génération...' : '🔑 Obtenir le Code WhatsApp'}
                        </button>
                      </div>

                      {pairingCode && (
                        <div style={{ marginTop: 10, padding: 14, background: 'rgba(37, 211, 102, 0.1)', border: '2px dashed #25d366', borderRadius: 10, textAlign: 'center' }}>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                            📱 Entrez ce code dans WhatsApp sur votre téléphone :
                          </div>
                          <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: 4, color: '#25d366', fontFamily: 'monospace' }}>
                            {pairingCode}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 8 }}>
                            WhatsApp &gt; Appareils connectés &gt; Connecter un appareil &gt; Connecter avec le numéro de téléphone.
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Message de fin / Formule de politesse (Rappel WhatsApp)</label>
              <textarea
                className="form-input"
                rows={4}
                value={params.config?.rappelCordial || ''}
                onChange={e => updateConf('rappelCordial', e.target.value)}
                placeholder="Merci de bien vouloir régulariser ce solde restant au plus tard à cette date.&#10;Nous restons à votre entière disposition.&#10;&#10;Cordialement,"
                style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit', padding: '10px 12px', lineHeight: 1.5 }}
              />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                Personnalisez la formule de politesse envoyée en bas de vos rappels WhatsApp (manuels et automatiques). Les détails de la facture (numéro, nom, montant total, déjà payé, reste à payer, échéance) restent insérés au-dessus automatiquement de manière identique.
              </span>
            </div>

            <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: 18, marginTop: 10, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Activer les rappels automatiques</h4>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                    Envoyer automatiquement les messages aux clients dont la date d'échéance est dépassée.
                  </p>
                </div>
                <label className="switch" style={{ position: 'relative', display: 'inline-block', width: 46, height: 26, flexShrink: 0 }}>
                  <input 
                    type="checkbox" 
                    checked={!!params.config?.rappelAutomatique} 
                    onChange={e => updateConf('rappelAutomatique', e.target.checked)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: params.config?.rappelAutomatique ? '#25d366' : 'var(--border-default)',
                    transition: '0.3s', borderRadius: 26
                  }}>
                    <span style={{
                      position: 'absolute', content: '""', height: 20, width: 20, left: 3, bottom: 3,
                      backgroundColor: '#fff', transition: '0.3s', borderRadius: '50%',
                      transform: params.config?.rappelAutomatique ? 'translateX(20px)' : 'none',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                    }} />
                  </span>
                </label>
              </div>

              {params.config?.rappelAutomatique && (
                <div className="form-group" style={{ maxWidth: 200 }}>
                  <label className="form-label">Heure d'envoi des rappels</label>
                  <input 
                    type="time" 
                    className="form-input" 
                    value={params.config?.rappelHeure || '08:00'} 
                    onChange={e => updateConf('rappelHeure', e.target.value)}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                    Heure locale à laquelle le robot enverra les messages.
                  </span>
                </div>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Modèle de facture */}
        <SectionCard Icon={FileIcon} title="Modèle de facture" iconColor="var(--info)">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 14 }}>
            {[
              { value: 'simple',        label: 'Simple',         desc: 'Design épuré, rapide' },
              { value: 'moderne',       label: 'Moderne',        desc: 'Coloré, contemporain' },
              { value: 'professionnel', label: 'Professionnel',  desc: 'Premium avec logo' },
            ].map(m => {
              const active = (params.config?.modeleFacture || 'moderne') === m.value;
              return (
                <div
                  key={m.value}
                  onClick={() => updateConf('modeleFacture', m.value)}
                  style={{
                    border: `2px solid ${active ? 'var(--brand)' : 'var(--border-default)'}`,
                    background: active ? 'var(--brand-muted)' : 'var(--bg-surface)',
                    borderRadius: 12, padding: 18, cursor: 'pointer',
                    transition: 'all var(--transition)', textAlign: 'center',
                  }}
                >
                  <div style={{ marginBottom: 10 }}>
                    <FileIcon size={26} style={{ color: active ? 'var(--brand)' : 'var(--text-muted)', margin: '0 auto' }} />
                  </div>
                  <div style={{ fontWeight: 700, marginBottom: 5, color: active ? 'var(--brand)' : 'var(--text-primary)', fontSize: 14 }}>{m.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{m.desc}</div>
                  {active && (
                    <div style={{ marginTop: 10 }}>
                      <span className="badge badge-brand"><CheckCircle size={10} /> Actif</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Apparence */}
        <SectionCard Icon={Palette} title="Apparence" iconColor="var(--purple)">
          <div className="flex items-center justify-between" style={{ padding: '16px 20px', background: 'var(--bg-surface)', borderRadius: 12, border: '1px solid var(--border-default)' }}>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 2 }}>Mode {isDark ? 'sombre' : 'clair'}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Actuellement en mode {isDark ? 'sombre' : 'clair'}</div>
            </div>
            <button className="btn btn-secondary" onClick={toggleTheme}>
              {isDark ? <><Sun size={15} /> Mode clair</> : <><Moon size={15} /> Mode sombre</>}
            </button>
          </div>
        </SectionCard>

        {/* Danger Zone */}
        <div className="card" style={{ border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.03)' }}>
          <div className="flex items-center gap-3" style={{ marginBottom: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--danger-muted)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={18} strokeWidth={1.8} />
            </div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: 'var(--danger)' }}>Zone de danger</h3>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 18, lineHeight: 1.6 }}>
            Cette action réinitialise les factures, dépenses, épargnes, remboursements et voyages. Vos <strong>clients</strong> et vos <strong>paramètres</strong> d'entreprise restent conservés.
          </p>
          <button className="btn btn-danger" onClick={handleReset} disabled={resetting}>
            <Trash2 size={15} /> {resetting ? 'Réinitialisation...' : 'Réinitialiser toutes les données'}
          </button>
        </div>
      </div>
    </div>
  );
}
