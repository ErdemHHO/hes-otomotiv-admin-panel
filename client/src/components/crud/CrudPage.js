import React, { useCallback, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-toastify";
import { FiEdit2, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi";

import { useAuth } from "../../context/AuthContext";
import { extractApiError } from "../../constants/marketplace";
import PageHeader from "../ui/PageHeader";
import ConfirmDialog from "../ui/ConfirmDialog";
import Notice from "../ui/Notice";

const SKELETON_ROWS = 6;
const PAGE_STEP = 50;

/**
 * Basit kayıt listeleri (kategori, marka, seri, araba, admin) için ortak sayfa.
 *  - columns:     [{ key, header, render(row), className, sortValue?(row) }]
 *  - filters:     [{ key, label, allLabel, options:[{value,label}], test(row, value) }]
 *  - deleteNote:  (row) => node | null     (silme onayında uyarı satırı)
 *  - renderAdd:   (close) => node          (modal içinde gösterilir)
 *  - renderEdit:  (row, close) => node     (editWrapped=false ise kendi modalını yönetir)
 */
function CrudPage({
  title,
  description,
  singular,
  rows,
  loading,
  error,
  onReload,
  columns,
  searchText,
  filters = [],
  deleteNote,
  getKey = (row) => row._id,
  getLabel = (row) => row.name,
  onDelete,
  renderAdd,
  renderEdit,
  editWrapped = true,
}) {
  const { isSuperAdmin } = useAuth();
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null); // { mode: "add" | "edit", row? }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [filterValues, setFilterValues] = useState({});
  const [sort, setSort] = useState({ key: null, dir: 1 });
  const [limit, setLimit] = useState(PAGE_STEP);

  const closeEditor = useCallback(() => {
    setEditor(null);
    onReload();
  }, [onReload]);

  const visibleRows = useMemo(() => {
    let list = rows || [];
    const q = query.trim().toLocaleLowerCase("tr-TR");
    if (q) list = list.filter((row) => (searchText ? searchText(row) : getLabel(row) || "").toLocaleLowerCase("tr-TR").includes(q));
    filters.forEach((f) => {
      const v = filterValues[f.key];
      if (v) list = list.filter((row) => f.test(row, v));
    });
    const col = columns.find((c) => c.key === sort.key);
    if (col?.sortValue) {
      list = [...list].sort((a, b) => {
        const x = col.sortValue(a);
        const y = col.sortValue(b);
        const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr");
        return r * sort.dir;
      });
    }
    return list;
  }, [rows, query, searchText, getLabel, filters, filterValues, columns, sort]);

  // Arama/filtre/sıralama değişince listeyi başa al
  const resetLimit = () => setLimit(PAGE_STEP);
  const shownRows = visibleRows.slice(0, limit);
  const toggleSort = (key) => {
    resetLimit();
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(toDelete);
      toast.success(`${singular} silindi.`);
      setToDelete(null);
      onReload();
    } catch (err) {
      toast.error(extractApiError(err, `${singular} silinemedi.`));
    } finally {
      setDeleting(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <main className="page">
        <PageHeader title={title} />
        <Notice tone="warning" title="Bu sayfayı görüntüleme yetkiniz yok.">
          {title} yönetimi yalnızca süper adminlere açıktır.
        </Notice>
      </main>
    );
  }

  return (
    <main className="page">
      <PageHeader title={title} description={description}>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ mode: "add" })}>
          <FiPlus aria-hidden="true" /> {singular} ekle
        </button>
      </PageHeader>

      {error && (
        <Notice tone="danger" title={`${title} alınamadı.`}>
          Bağlantınızı kontrol edip tekrar deneyin.{" "}
          <button type="button" className="btn btn-link p-0 align-baseline" onClick={onReload}>
            Tekrar dene
          </button>
        </Notice>
      )}

      <section className="panel">
        <div className="panel-toolbar">
          <label className="search-box">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); resetLimit(); }}
              placeholder={`${singular} ara`}
              aria-label={`${singular} ara`}
            />
          </label>
          {filters.map((f) => (
            <select
              key={f.key}
              className="form-select form-select-sm w-auto"
              value={filterValues[f.key] || ""}
              onChange={(e) => { setFilterValues((v) => ({ ...v, [f.key]: e.target.value })); resetLimit(); }}
              aria-label={f.label}
            >
              <option value="">{f.allLabel || f.label}</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ))}
          <span className="count ms-auto">
            {loading ? "Yükleniyor…" : `${visibleRows.length} / ${(rows || []).length} kayıt`}
          </span>
        </div>

        <div className="table-wrap">
          <table className="grid grid-compact">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className={c.className} aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                    {c.sortValue ? (
                      <button type="button" className="th-btn" onClick={() => toggleSort(c.key)}>
                        {c.header}{sort.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                      </button>
                    ) : c.header}
                  </th>
                ))}
                <th className="text-end">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: SKELETON_ROWS }, (_, i) => (
                  <tr key={i} aria-hidden="true">
                    {columns.concat({ key: "actions" }).map((c) => (
                      <td key={c.key}><span className="skeleton" /></td>
                    ))}
                  </tr>
                ))}

              {!loading && shownRows.map((row) => (
                <tr key={getKey(row)}>
                  {columns.map((c) => (
                    <td key={c.key} className={c.className}>{c.render(row)}</td>
                  ))}
                  <td className="text-end actions">
                    <button type="button" className="icon-btn sm" onClick={() => setEditor({ mode: "edit", row })} aria-label={`${getLabel(row)} düzenle`} title="Düzenle">
                      <FiEdit2 aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn sm danger" onClick={() => setToDelete(row)} aria-label={`${getLabel(row)} kaydını sil`} title="Sil">
                      <FiTrash2 aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}

              {!loading && !error && visibleRows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="empty-cell">
                    {query
                      ? `"${query}" ile eşleşen ${singular.toLocaleLowerCase("tr-TR")} yok.`
                      : `Henüz ${singular.toLocaleLowerCase("tr-TR")} eklenmemiş. Başlamak için "${singular} ekle"ye tıklayın.`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {visibleRows.length > limit && (
          <div className="pager justify-content-center">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setLimit((l) => l + PAGE_STEP)}>
              Daha fazla göster ({visibleRows.length - limit} kayıt daha)
            </button>
          </div>
        )}
      </section>

      <Modal show={editor?.mode === "add"} onHide={closeEditor} size="lg" centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title as="h5">{singular} ekle</Modal.Title>
        </Modal.Header>
        <Modal.Body>{editor?.mode === "add" && renderAdd(closeEditor)}</Modal.Body>
      </Modal>

      {editor?.mode === "edit" && editWrapped && (
        <Modal show onHide={closeEditor} size="lg" centered backdrop="static">
          <Modal.Header closeButton>
            <Modal.Title as="h5">{singular} düzenle</Modal.Title>
          </Modal.Header>
          <Modal.Body>{renderEdit(editor.row, closeEditor)}</Modal.Body>
        </Modal>
      )}
      {editor?.mode === "edit" && !editWrapped && renderEdit(editor.row, closeEditor)}

      <ConfirmDialog
        show={Boolean(toDelete)}
        title={`${singular} silinsin mi?`}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <strong>{toDelete && getLabel(toDelete)}</strong> kalıcı olarak silinecek. Bu işlem geri alınamaz.
        {toDelete && deleteNote?.(toDelete) && <p className="mt-2 mb-0 text-red">{deleteNote(toDelete)}</p>}
      </ConfirmDialog>
    </main>
  );
}

export default CrudPage;
