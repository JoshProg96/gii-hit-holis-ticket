import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Copy, CheckSquare, Sliders, X } from 'lucide-react';

export const QUESTION_TYPES = [
  { value: 'text', label: 'Short answer (Teks Singkat)' },
  { value: 'textarea', label: 'Paragraph (Paragraf)' },
  { value: 'radio', label: 'Multiple choice (Pilihan Ganda)' },
  { value: 'checkbox', label: 'Checkboxes (Kotak Centang)' },
  { value: 'dropdown', label: 'Drop-down (Dropdown Pilihan)' },
  { value: 'file', label: 'File upload (Unggah File/Foto)' },
  { value: 'linear_scale', label: 'Linear scale (Skala 1 - 10)' },
  { value: 'rating', label: 'Rating (Bintang 1 - 5)' },
  { value: 'mc_grid', label: 'Multiple-choice grid (Tabel Pilihan)' },
  { value: 'checkbox_grid', label: 'Tick box grid (Tabel Centang)' },
  { value: 'date', label: 'Date (Tanggal)' },
  { value: 'time', label: 'Time (Waktu / Jam)' },
];

export default function DynamicFormBuilderModal({
  event,
  supabase,
  showToast,
  onClose,
}) {
  const [formFields, setFormFields] = useState([]);
  const [loadingFields, setLoadingFields] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!event) return;
    const fetchFields = async () => {
      setLoadingFields(true);
      const { data, error } = await supabase
        .from('event_form_fields')
        .select('*')
        .eq('event_id', event.id)
        .order('order_index', { ascending: true });

      if (error) {
        console.error('Gagal ambil form fields:', error);
        setFormFields([]);
      } else {
        const normalized = (data || []).map((field) => {
          let parsedOpts = field.options || [];
          if (typeof parsedOpts === 'string') {
            try {
              parsedOpts = JSON.parse(parsedOpts);
            } catch {
              parsedOpts = [];
            }
          }

          let valRules = field.validation_rules || {};
          if (typeof valRules === 'string') {
            try {
              valRules = JSON.parse(valRules);
            } catch {
              valRules = {};
            }
          }

          const isChoice = ['radio', 'checkbox', 'dropdown'].includes(field.field_type);
          const formattedOpts = isChoice
            ? (Array.isArray(parsedOpts) ? parsedOpts : []).map((opt) =>
                typeof opt === 'object' && opt !== null
                  ? { label: opt.label || '', quota: opt.quota || '' }
                  : { label: String(opt), quota: '' }
              )
            : parsedOpts;

          return {
            ...field,
            options: formattedOpts,
            validation_rules: valRules,
          };
        });
        setFormFields(normalized);
      }
      setLoadingFields(false);
    };

    fetchFields();
  }, [event, supabase]);

  const handleAddField = () => {
    const newField = {
      id: `temp_${Date.now()}`,
      event_id: event.id,
      label: '',
      field_type: 'radio',
      options: [
        { label: 'Opsi 1', quota: '' },
        { label: 'Opsi 2', quota: '' },
      ],
      placeholder: '',
      is_required: false,
      validation_rules: { allow_other: false },
      order_index: formFields.length + 1,
      isNew: true,
    };
    setFormFields([...formFields, newField]);
  };

  const handleDuplicateField = (idx) => {
    const src = formFields[idx];
    const copy = {
      ...JSON.parse(JSON.stringify(src)),
      id: `temp_${Date.now()}`,
      label: `${src.label} (Salinan)`,
      isNew: true,
    };
    const next = [...formFields];
    next.splice(idx + 1, 0, copy);
    setFormFields(next);
  };

  const handleFieldTypeChange = (idx, newType) => {
    const updated = [...formFields];
    const current = { ...updated[idx], field_type: newType };

    if (['radio', 'checkbox', 'dropdown'].includes(newType)) {
      if (!Array.isArray(current.options) || current.options.length === 0) {
        current.options = [
          { label: 'Opsi 1', quota: '' },
          { label: 'Opsi 2', quota: '' },
        ];
      }
    } else if (newType === 'linear_scale') {
      current.validation_rules = {
        ...current.validation_rules,
        min: 1,
        max: 5,
        min_label: 'Sangat Kurang',
        max_label: 'Sangat Baik',
      };
    } else if (newType === 'rating') {
      current.validation_rules = {
        ...current.validation_rules,
        max_stars: 5,
      };
    } else if (['mc_grid', 'checkbox_grid'].includes(newType)) {
      current.validation_rules = {
        ...current.validation_rules,
        rows: current.validation_rules?.rows || ['Baris 1', 'Baris 2'],
        cols: current.validation_rules?.cols || ['Kolom 1', 'Kolom 2', 'Kolom 3'],
      };
    }

    updated[idx] = current;
    setFormFields(updated);
  };

  const updateField = (idx, patch) => {
    const updated = [...formFields];
    updated[idx] = { ...updated[idx], ...patch };
    setFormFields(updated);
  };

  const updateValidation = (idx, patch) => {
    const updated = [...formFields];
    updated[idx] = {
      ...updated[idx],
      validation_rules: { ...(updated[idx].validation_rules || {}), ...patch },
    };
    setFormFields(updated);
  };

  const handleAddOption = (fieldIdx) => {
    const updated = [...formFields];
    const opts = updated[fieldIdx].options || [];
    updated[fieldIdx].options = [...opts, { label: `Opsi ${opts.length + 1}`, quota: '' }];
    setFormFields(updated);
  };

  const handleRemoveOption = (fieldIdx, optIdx) => {
    const updated = [...formFields];
    updated[fieldIdx].options = updated[fieldIdx].options.filter((_, i) => i !== optIdx);
    setFormFields(updated);
  };

  const handleOptionChange = (fieldIdx, optIdx, key, val) => {
    const updated = [...formFields];
    updated[fieldIdx].options[optIdx][key] = val;
    setFormFields(updated);
  };

  const handleRemoveField = async (field, idx) => {
    if (!field.isNew && !String(field.id).startsWith('temp_')) {
      const { error } = await supabase.from('event_form_fields').delete().eq('id', field.id);
      if (error) {
        showToast(`Gagal menghapus pertanyaan: ${error.message}`, 'error');
        return;
      }
    }
    setFormFields(formFields.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      for (let i = 0; i < formFields.length; i++) {
        const f = formFields[i];
        const payload = {
          event_id: event.id,
          label: f.label?.trim() || `Pertanyaan ${i + 1}`,
          field_type: f.field_type,
          options: f.options || [],
          placeholder: f.placeholder || '',
          is_required: Boolean(f.is_required),
          validation_rules: f.validation_rules || {},
          order_index: i + 1,
        };

        if (f.isNew || String(f.id).startsWith('temp_')) {
          const { error } = await supabase.from('event_form_fields').insert([payload]);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('event_form_fields').update(payload).eq('id', f.id);
          if (error) throw error;
        }
      }
      showToast(`Formulir "${event.name}" berhasil disimpan!`);
      onClose();
    } catch (err) {
      showToast(`Gagal menyimpan formulir: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-3 md:p-4 z-50 overflow-y-auto">
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-300 my-6 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div
          className="px-6 py-4 text-white flex justify-between items-center shrink-0"
          style={{ backgroundColor: event.theme_color || '#312e81' }}
        >
          <div>
            <span className="text-[10px] bg-black/25 text-white font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Google-Style Form Builder &amp; Kuota Sesi
            </span>
            <h3 className="font-bold text-sm md:text-base text-white mt-1">
              Editor Form: {event.name}
            </h3>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-black/20">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 md:p-6 space-y-4 overflow-y-auto flex-1">
          {loadingFields ? (
            <div className="text-center py-10 text-xs text-slate-500">
              <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Memuat pertanyaan formulir...
            </div>
          ) : (
            <>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-xs space-y-1.5">
                <div className="font-bold text-slate-800">⚡ Field Otomatis Sudah Aktif:</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  <strong>Nama Lengkap</strong>, <strong>No. WhatsApp</strong>, dan <strong>Email</strong> (jika diaktifkan) sudah otomatis ada di form. Tambahkan pertanyaan khusus acara di bawah ini.
                </p>
              </div>

              {formFields.length === 0 ? (
                <div className="p-8 bg-white rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-2">
                  <p className="font-semibold text-slate-700">Belum ada pertanyaan tambahan.</p>
                  <p>Klik tombol <strong>+ Tambah Pertanyaan Baru</strong> di bawah untuk mulai membuat form.</p>
                </div>
              ) : (
                formFields.map((field, idx) => {
                  const rules = field.validation_rules || {};
                  const isChoiceType = ['radio', 'checkbox', 'dropdown'].includes(field.field_type);
                  const supportsOther = ['radio', 'checkbox'].includes(field.field_type);

                  return (
                    <div
                      key={field.id}
                      className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 border-l-4"
                      style={{ borderLeftColor: event.theme_color || '#4f46e5' }}
                    >
                      {/* Baris Judul Pertanyaan & Tipe */}
                      <div className="flex flex-col sm:flex-row gap-3 items-start justify-between">
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => updateField(idx, { label: e.target.value })}
                          placeholder="Ketik Pertanyaan (contoh: Asal Ibadah / Gereja)"
                          className="w-full sm:flex-1 p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500"
                        />

                        <select
                          value={field.field_type}
                          onChange={(e) => handleFieldTypeChange(idx, e.target.value)}
                          className="w-full sm:w-60 p-2.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-800"
                        >
                          {QUESTION_TYPES.map((qt) => (
                            <option key={qt.value} value={qt.value}>
                              {qt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Deskripsi / Sub-keterangan pertanyaan */}
                      <input
                        type="text"
                        value={field.placeholder || ''}
                        onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        placeholder="Deskripsi / petunjuk pengisian di bawah pertanyaan (Opsional)"
                        className="w-full p-2 border-b border-slate-200 text-[11px] text-slate-600 focus:outline-none focus:border-indigo-500"
                      />

                      {/* OPSI UNTUK RADIO / CHECKBOX / DROPDOWN */}
                      {isChoiceType && (
                        <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                          <div className="flex justify-between items-center text-[11px] font-bold text-slate-600">
                            <span>Daftar Pilihan Jawaban:</span>
                            <span className="text-slate-400 font-normal">Kosongkan Quota jika tidak dibatasi</span>
                          </div>

                          {(field.options || []).map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2">
                              <span className="text-slate-400 text-xs w-4 text-center">
                                {field.field_type === 'checkbox' ? '☐' : field.field_type === 'dropdown' ? `${oIdx + 1}.` : '⚪'}
                              </span>
                              <input
                                type="text"
                                value={opt.label}
                                onChange={(e) => handleOptionChange(idx, oIdx, 'label', e.target.value)}
                                placeholder={`Opsi ${oIdx + 1}`}
                                className="flex-1 p-2 border border-slate-300 rounded-lg bg-white text-xs font-medium text-slate-800"
                              />

                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[10px] font-bold text-slate-500">Quota:</span>
                                <input
                                  type="number"
                                  value={opt.quota || ''}
                                  onChange={(e) => handleOptionChange(idx, oIdx, 'quota', e.target.value)}
                                  placeholder="∞"
                                  className="w-20 p-2 border border-slate-300 rounded-lg bg-white text-xs font-mono font-bold text-indigo-700 text-center"
                                />
                              </div>

                              {(field.options || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOption(idx, oIdx)}
                                  className="text-rose-500 hover:text-rose-700 p-1 text-xs font-bold"
                                  title="Hapus Opsi"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          ))}

                          {/* Pratinjau baris "Other" jika diaktifkan */}
                          {supportsOther && rules.allow_other && (
                            <div className="flex items-center gap-2 pt-1">
                              <span className="text-slate-400 text-xs w-4 text-center">
                                {field.field_type === 'checkbox' ? '☐' : '⚪'}
                              </span>
                              <div className="flex-1 flex items-center gap-2 p-2 bg-amber-50/70 border border-amber-200 rounded-lg text-xs">
                                <span className="font-semibold text-slate-700">Other:</span>
                                <span className="flex-1 border-b border-dashed border-slate-400 text-[11px] text-slate-400 italic">
                                  Jemaat mengetik jawaban sendiri di sini...
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateValidation(idx, { allow_other: false })}
                                className="text-rose-500 hover:text-rose-700 p-1 text-xs font-bold"
                                title="Hapus opsi Other"
                              >
                                ✕
                              </button>
                            </div>
                          )}

                          {/* Tombol Add Option or Add "Other" */}
                          <div className="flex items-center gap-2 pt-1 text-xs">
                            <button
                              type="button"
                              onClick={() => handleAddOption(idx)}
                              className="text-indigo-600 hover:text-indigo-800 font-bold"
                            >
                              + Add option
                            </button>
                            {supportsOther && !rules.allow_other && (
                              <>
                                <span className="text-slate-400">or</span>
                                <button
                                  type="button"
                                  onClick={() => updateValidation(idx, { allow_other: true })}
                                  className="text-teal-700 hover:text-teal-900 font-bold underline"
                                >
                                  Add &quot;Other&quot;
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* PENGATURAN LINEAR SCALE */}
                      {field.field_type === 'linear_scale' && (
                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3 text-xs">
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-slate-700">Rentang Skala:</span>
                            <select
                              value={rules.min ?? 1}
                              onChange={(e) => updateValidation(idx, { min: Number(e.target.value) })}
                              className="p-1.5 border border-slate-300 rounded bg-white font-bold"
                            >
                              <option value={0}>0</option>
                              <option value={1}>1</option>
                            </select>
                            <span>sampai</span>
                            <select
                              value={rules.max ?? 5}
                              onChange={(e) => updateValidation(idx, { max: Number(e.target.value) })}
                              className="p-1.5 border border-slate-300 rounded bg-white font-bold"
                            >
                              {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <option key={n} value={n}>{n}</option>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={rules.min_label || ''}
                              onChange={(e) => updateValidation(idx, { min_label: e.target.value })}
                              placeholder="Label kiri (contoh: Sangat Kurang)"
                              className="p-2 border border-slate-300 rounded bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={rules.max_label || ''}
                              onChange={(e) => updateValidation(idx, { max_label: e.target.value })}
                              placeholder="Label kanan (contoh: Sangat Baik)"
                              className="p-2 border border-slate-300 rounded bg-white text-xs"
                            />
                          </div>
                        </div>
                      )}

                      {/* PENGATURAN RATING */}
                      {field.field_type === 'rating' && (
                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center gap-3 text-xs">
                          <span className="font-semibold text-slate-700">Jumlah Bintang Maksimal:</span>
                          <select
                            value={rules.max_stars || 5}
                            onChange={(e) => updateValidation(idx, { max_stars: Number(e.target.value) })}
                            className="p-1.5 border border-slate-300 rounded bg-white font-bold"
                          >
                            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                              <option key={n} value={n}>{n} Bintang ⭐</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* PENGATURAN GRID (MULTIPLE-CHOICE GRID & TICK BOX GRID) */}
                      {['mc_grid', 'checkbox_grid'].includes(field.field_type) && (
                        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="space-y-2">
                            <div className="font-bold text-slate-700">Baris (Rows):</div>
                            {(rules.rows || ['Baris 1']).map((r, rIdx) => (
                              <div key={rIdx} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={r}
                                  onChange={(e) => {
                                    const nextRows = [...(rules.rows || [])];
                                    nextRows[rIdx] = e.target.value;
                                    updateValidation(idx, { rows: nextRows });
                                  }}
                                  className="flex-1 p-1.5 border border-slate-300 rounded bg-white"
                                />
                                {(rules.rows || []).length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateValidation(idx, {
                                        rows: rules.rows.filter((_, i) => i !== rIdx),
                                      })
                                    }
                                    className="text-rose-500 px-1"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateValidation(idx, {
                                  rows: [...(rules.rows || []), `Baris ${(rules.rows || []).length + 1}`],
                                })
                              }
                              className="text-indigo-600 font-bold text-[11px]"
                            >
                              + Tambah Baris
                            </button>
                          </div>

                          <div className="space-y-2">
                            <div className="font-bold text-slate-700">Kolom (Columns):</div>
                            {(rules.cols || ['Kolom 1']).map((c, cIdx) => (
                              <div key={cIdx} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={c}
                                  onChange={(e) => {
                                    const nextCols = [...(rules.cols || [])];
                                    nextCols[cIdx] = e.target.value;
                                    updateValidation(idx, { cols: nextCols });
                                  }}
                                  className="flex-1 p-1.5 border border-slate-300 rounded bg-white"
                                />
                                {(rules.cols || []).length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateValidation(idx, {
                                        cols: rules.cols.filter((_, i) => i !== cIdx),
                                      })
                                    }
                                    className="text-rose-500 px-1"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateValidation(idx, {
                                  cols: [...(rules.cols || []), `Kolom ${(rules.cols || []).length + 1}`],
                                })
                              }
                              className="text-indigo-600 font-bold text-[11px]"
                            >
                              + Tambah Kolom
                            </button>
                          </div>
                        </div>
                      )}

                      {/* RESPONSE VALIDATION (UNTUK TEXT, TEXTAREA, CHECKBOX) */}
                      {['text', 'textarea', 'checkbox'].includes(field.field_type) && (
                        <div className="bg-slate-50/80 p-3 rounded-lg border border-slate-200 space-y-2 text-[11px]">
                          <div className="flex items-center gap-1.5 font-bold text-slate-600">
                            <Sliders size={12} /> Response Validation (Opsional):
                          </div>

                          {field.field_type === 'text' && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={rules.text_rule || ''}
                                onChange={(e) => updateValidation(idx, { text_rule: e.target.value })}
                                className="p-2 border border-slate-300 rounded bg-white font-medium"
                              >
                                <option value="">Tanpa Validasi Khusus</option>
                                <option value="number">Harus Angka (Number)</option>
                                <option value="email">Harus Format Email</option>
                                <option value="min_len">Minimal Karakter</option>
                                <option value="max_len">Maksimal Karakter</option>
                              </select>

                              {['min_len', 'max_len'].includes(rules.text_rule) && (
                                <input
                                  type="number"
                                  value={rules.rule_value || ''}
                                  onChange={(e) => updateValidation(idx, { rule_value: e.target.value })}
                                  placeholder="Jumlah karakter"
                                  className="p-2 border border-slate-300 rounded bg-white"
                                />
                              )}

                              {rules.text_rule && (
                                <input
                                  type="text"
                                  value={rules.custom_error || ''}
                                  onChange={(e) => updateValidation(idx, { custom_error: e.target.value })}
                                  placeholder="Pesan error jika salah (opsional)"
                                  className="p-2 border border-slate-300 rounded bg-white"
                                />
                              )}
                            </div>
                          )}

                          {field.field_type === 'textarea' && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={rules.text_rule || ''}
                                onChange={(e) => updateValidation(idx, { text_rule: e.target.value })}
                                className="p-2 border border-slate-300 rounded bg-white font-medium"
                              >
                                <option value="">Tanpa Validasi Panjang</option>
                                <option value="min_len">Minimal Karakter</option>
                                <option value="max_len">Maksimal Karakter</option>
                              </select>

                              {rules.text_rule && (
                                <>
                                  <input
                                    type="number"
                                    value={rules.rule_value || ''}
                                    onChange={(e) => updateValidation(idx, { rule_value: e.target.value })}
                                    placeholder="Jumlah karakter"
                                    className="p-2 border border-slate-300 rounded bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={rules.custom_error || ''}
                                    onChange={(e) => updateValidation(idx, { custom_error: e.target.value })}
                                    placeholder="Pesan error (opsional)"
                                    className="p-2 border border-slate-300 rounded bg-white"
                                  />
                                </>
                              )}
                            </div>
                          )}

                          {field.field_type === 'checkbox' && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={rules.cb_rule || ''}
                                onChange={(e) => updateValidation(idx, { cb_rule: e.target.value })}
                                className="p-2 border border-slate-300 rounded bg-white font-medium"
                              >
                                <option value="">Bebas Pilih Berapa Saja</option>
                                <option value="min_select">Pilih Minimal (Select at least)</option>
                                <option value="max_select">Pilih Maksimal (Select at most)</option>
                                <option value="exact_select">Pilih Tepat (Select exactly)</option>
                              </select>

                              {rules.cb_rule && (
                                <>
                                  <input
                                    type="number"
                                    min={1}
                                    value={rules.cb_count || ''}
                                    onChange={(e) => updateValidation(idx, { cb_count: e.target.value })}
                                    placeholder="Jumlah pilihan"
                                    className="p-2 border border-slate-300 rounded bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={rules.custom_error || ''}
                                    onChange={(e) => updateValidation(idx, { custom_error: e.target.value })}
                                    placeholder="Pesan error (opsional)"
                                    className="p-2 border border-slate-300 rounded bg-white"
                                  />
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Footer Kartu Pertanyaan: Wajib Diisi, Duplikat, Hapus */}
                      <div className="flex flex-wrap justify-between items-center pt-2 border-t border-slate-100 text-xs gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(field.is_required)}
                            onChange={(e) => updateField(idx, { is_required: e.target.checked })}
                            className="w-4 h-4 text-indigo-600 rounded"
                          />
                          <span className="font-semibold text-slate-700">Wajib Diisi (Required)</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDuplicateField(idx)}
                            className="text-slate-600 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1"
                            title="Duplikat Pertanyaan"
                          >
                            <Copy size={13} /> Duplikat
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveField(field, idx)}
                            className="text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                          >
                            <Trash2 size={13} /> Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              <button
                type="button"
                onClick={handleAddField}
                className="w-full py-3.5 border-2 border-dashed border-indigo-300 hover:border-indigo-500 bg-white hover:bg-indigo-50/50 text-indigo-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition"
              >
                <Plus size={16} /> Tambah Pertanyaan Baru
              </button>
            </>
          )}
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-xs text-slate-600 font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            style={{ backgroundColor: event.theme_color || '#4f46e5' }}
            className="px-5 py-2 text-white font-bold text-xs rounded-lg shadow-md hover:opacity-90 transition disabled:opacity-50"
          >
            {saving ? 'Menyimpan Form...' : 'Simpan Perubahan Formulir'}
          </button>
        </div>
      </div>
    </div>
  );
}
