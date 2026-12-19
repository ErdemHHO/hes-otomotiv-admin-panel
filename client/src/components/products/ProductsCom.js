import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Badge, Button, Form, Modal, Table } from "react-bootstrap";
import { toast } from "react-toastify";
import DataTable from "react-data-table-component";
import * as api from "../../api/index.js";
import * as mpApi from "../../api/marketplace.js";
import {
  extractApiError,
  MARKETPLACES,
  MARKETPLACE_META,
} from "../../constants/marketplace";
import PhotoModal from "./PhotoModal";
import FormCom from "./FormCom";
import UpFormCom from "./UpFormCom";
import ProductUpdateModal from "./ProductUpdateModal";
import BuldPriceUpdateModal from "./BuldPriceUpdateModal";
import StatusBadge from "../marketplace/StatusBadge";
import ProductMarketplaceModal from "../marketplace/ProductMarketplaceModal";
import { TiTickOutline } from "react-icons/ti";
import { AiFillSetting, AiFillDelete, AiOutlineArrowUp } from "react-icons/ai";
import { FaTimes } from "react-icons/fa";
import { BiStore } from "react-icons/bi";

function ProductsCom() {
  const [products, setProducts] = useState([]);
  const [searchProducts, setSearchProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [productSlug, setProductSlug] = useState("");
  const [activePage, setActivePage] = useState("urunler");

  const [modalShow, setModalShow] = useState(false);
  const [modalShow2, setModalShow2] = useState(false);
  const [modalShow3, setModalShow3] = useState(false);
  const [selectedImage, setSelectedImage] = useState("");

  const [query, setQuery] = useState("");

  // Pazaryeri state'leri
  const [listingStatuses, setListingStatuses] = useState({});
  const [mpFilter, setMpFilter] = useState("all");
  const [mpModal, setMpModal] = useState({
    show: false,
    product: null,
    marketplace: MARKETPLACES.TRENDYOL,
  });
  const [selectedRows, setSelectedRows] = useState([]);
  const [toggleCleared, setToggleCleared] = useState(false);
  const [bulkPublishing, setBulkPublishing] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const fetchListingStatuses = useCallback(async (productList) => {
    const ids = (productList || []).map((p) => p._id).filter(Boolean);
    if (ids.length === 0) return;

    const merged = {};
    const CHUNK_SIZE = 100;
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      try {
        const res = await mpApi.getListingsStatus(chunk);
        if (res.data?.statuses) {
          Object.assign(merged, res.data.statuses);
        }
      } catch (err) {
        console.log("Pazaryeri durumları alınamadı:", err);
      }
    }
    setListingStatuses((prev) => ({ ...prev, ...merged }));
  }, []);

  useEffect(() => {
    const getBrands = async () => {
      try {
        const response = await api.markalariGetir();
        setBrands(response.data.brands);
      } catch (error) {
        console.log(error);
      }
    };

    const getProducts = async () => {
      try {
        const response = await api.urunleriGetir();
        const list = response.data.products || [];
        setProducts(list);
        fetchListingStatuses(list);
      } catch (error) {
        console.log(error);
      }
    };
    getBrands();
    getProducts();
  }, [activePage, modalShow2, fetchListingStatuses]);

  const handleSearch = async (e) => {
    e.preventDefault();
    try {
      const response = await api.urunBul(query);
      const found = response.data.products || [];
      setSearchProducts(found);
      fetchListingStatuses(found);

      if (response.data.success === true) {
        toast.success(`${found.length} Ürün bulundu`, {
          position: toast.POSITION.TOP_CENTER,
          autoClose: 2000,
        });
      } else {
        toast.error("Arama Sonucu Bulunamadı", {
          position: toast.POSITION.TOP_CENTER,
          autoClose: 2000,
        });
      }
    } catch (error) {
      console.log(error);
      toast.error("Arama Sonucu Bulunamadı", {
        position: toast.POSITION.TOP_CENTER,
        autoClose: 2000,
      });
    }
    setQuery("");
  };

  const handlePageChange = (page) => {
    setActivePage(page);
  };

  const deleteFunction = async (slug) => {
    try {
      const response = await api.urunSil(slug);
      setProducts((prevProducts) =>
        prevProducts.filter((product) => product.slug !== slug)
      );
      toast.success(response.data.message, {
        position: toast.POSITION.TOP_CENTER,
        autoClose: 2000,
      });
    } catch (error) {
      console.log(error);
      toast.error(error.response.data.message, {
        position: toast.POSITION.TOP_CENTER,
        autoClose: 2000,
      });
    }
  };

  const handleProductUpdate = (slug) => {
    setProductSlug(slug);
    handlePageChange("urun-guncelle");
  };

  const handleProductUpdate2 = (slug) => {
    setProductSlug(slug);
    setModalShow2(true);
  };

  const handleModalClose2 = () => {
    setModalShow2(false);
  };
  const handleModalClose3 = () => {
    setModalShow3(false);
  };

  const handleImageClick = (image) => {
    setSelectedImage(image);
    setModalShow(true);
  };

  const handleModalClose = () => {
    setModalShow(false);
    setSelectedImage("");
  };

  const openMarketplaceModal = (product, marketplace = MARKETPLACES.TRENDYOL) => {
    setMpModal({ show: true, product, marketplace });
  };

  const handleBulkPublish = async (mp) => {
    const ids = selectedRows.map((r) => r._id).filter(Boolean);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Seçili ${ids.length} ürünü ${MARKETPLACE_META[mp].label} pazaryerine göndermek istiyor musunuz?`
      )
    ) {
      return;
    }

    setBulkPublishing(true);
    try {
      const res = await mpApi.bulkPublishProducts(mp, ids);
      const data = res.data;
      setBulkResult({ marketplace: mp, ...data });
      toast.info(
        `${MARKETPLACE_META[mp].label}: ${data.succeeded?.length || 0} başarılı, ${
          data.failed?.length || 0
        } hatalı.`
      );
      setToggleCleared((prev) => !prev);
      setSelectedRows([]);
      fetchListingStatuses(searchProducts.length > 0 ? searchProducts : products);
    } catch (err) {
      toast.error(extractApiError(err, "Toplu gönderim başarısız."));
    } finally {
      setBulkPublishing(false);
    }
  };

  const baseList = searchProducts.length > 0 ? searchProducts : products;

  const filteredProducts = useMemo(() => {
    if (mpFilter === "all") return baseList;
    return baseList.filter((p) => {
      const st = listingStatuses[p._id] || {};
      const ty = st.trendyol || null;
      const hb = st.hepsiburada || null;
      switch (mpFilter) {
        case "ty_none":
          return !ty;
        case "ty_active":
          return ty === "active";
        case "hb_none":
          return !hb;
        case "hb_active":
          return hb === "active";
        case "failed":
          return (
            ty === "failed" ||
            ty === "rejected" ||
            hb === "failed" ||
            hb === "rejected"
          );
        default:
          return true;
      }
    });
  }, [baseList, mpFilter, listingStatuses]);

  const columns = [
    {
      name: "Fotoğraf",
      selector: (row) => row.image_urls,
      sortable: false,
      center: true,
      width: "82px",
      cell: (row) => (
        <img
          src={
            row.image_urls && row.image_urls.length > 0 ? row.image_urls[0] : ""
          }
          alt={row.name}
          style={{ width: "50px", height: "auto", cursor: "pointer" }}
          onClick={() =>
            handleImageClick(
              row.image_urls && row.image_urls.length > 0
                ? row.image_urls[0]
                : ""
            )
          }
        />
      ),
    },
    {
      name: "Stok Kodu",
      selector: (row) => row.stockCode,
      width: "105px",
      sortable: true,
    },
    {
      name: "Oem No",
      selector: (row) => row.oemNumber,
      width: "100px",
      sortable: true,
    },
    {
      name: "Ürün Adı",
      selector: (row) => row.name,
      width: "175px",
      sortable: true,
      cell: (row) => (
        <a
          href={`http://www.hes-otomotiv.com/${row.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-decoration-none text-dark"
        >
          {row.name}
        </a>
      ),
    },
    {
      name: "Marka",
      selector: (row) => {
        const brand = brands.find((item) => row.brand_id === item._id);
        return brand ? brand.name : "";
      },
      width: "100px",
      sortable: true,
    },
    {
      name: "Stok",
      selector: (row) => row.stock,
      width: "70px",
      sortable: true,
    },
    {
      name: "Satış F.",
      selector: (row) => row.sellingPrice,
      width: "86px",
      sortable: true,
    },
    {
      name: "Aktiflik",
      selector: (row) => row.isActive,
      sortable: true,
      center: true,
      width: "80px",
      cell: (row) => (
        <div>
          {row.isActive ? (
            <TiTickOutline size={20} className="isActiveYes" />
          ) : (
            <FaTimes size={20} className="isActiveNo" />
          )}
        </div>
      ),
    },
    {
      name: "Trendyol",
      sortable: true,
      center: true,
      width: "105px",
      selector: (row) => listingStatuses[row._id]?.trendyol || "",
      cell: (row) => (
        <StatusBadge
          status={listingStatuses[row._id]?.trendyol || null}
          onClick={() => openMarketplaceModal(row, MARKETPLACES.TRENDYOL)}
        />
      ),
    },
    {
      name: "Hepsiburada",
      sortable: true,
      center: true,
      width: "110px",
      selector: (row) => listingStatuses[row._id]?.hepsiburada || "",
      cell: (row) => (
        <StatusBadge
          status={listingStatuses[row._id]?.hepsiburada || null}
          onClick={() => openMarketplaceModal(row, MARKETPLACES.HEPSIBURADA)}
        />
      ),
    },
    {
      name: "İşlemler",
      sortable: false,
      center: true,
      width: "175px",
      cell: (row) => (
        <div className="d-flex gap-1">
          <Button
            variant="outline-success"
            size="sm"
            title="Pazaryerine Gönder / Ayarlar"
            onClick={() => openMarketplaceModal(row, MARKETPLACES.TRENDYOL)}
          >
            <BiStore />
          </Button>
          <Button
            variant="outline-warning"
            size="sm"
            title="Hızlı Güncelle"
            onClick={() => handleProductUpdate2(row.slug)}
          >
            <AiOutlineArrowUp />
          </Button>
          <Button
            variant="outline-primary"
            size="sm"
            title="Düzenle"
            onClick={() => handleProductUpdate(row.slug)}
          >
            <AiFillSetting />
          </Button>
          <Button
            variant="outline-danger"
            size="sm"
            title="Sil"
            onClick={() => deleteFunction(row.slug)}
          >
            <AiFillDelete />
          </Button>
        </div>
      ),
    },
  ];

  const paginationOptions = {
    rowsPerPageText: "Sayfa başına satır:",
    rangeSeparatorText: "e",
    selectAllRowsItem: true,
    selectAllRowsItemText: "Tüm satırları seç",
  };
  const customStyles = {
    cells: {
      style: {
        borderStyle: "solid",
        borderColor: "#959696",
        borderWidth: "0.1px",
      },
    },
  };

  return (
    <div>
      <main className="main col-md-9 ms-sm-auto col-lg-10 px-md-4">
        <div className="d-flex justify-content-between flex-wrap flex-md-nowrap align-items-center pt-3 pb-2 mb-3 border-bottom">
          <h1 className="h2">Ürünler</h1>
          <div className="btn-toolbar mb-2 mb-md-0">
            <div className="btn-group me-2">
              {activePage === "urunler" ? (
                <div className="d-flex">
                  <div className="mx-1">
                    <Button
                      variant="outline-danger"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setModalShow3(true)}
                    >
                      Toplu Fiyat Güncelleme
                    </Button>
                  </div>
                  <div className="mx-1">
                    <Button
                      variant="outline-success"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => handlePageChange("urun-ekle")}
                    >
                      Yeni Ekle
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline-success"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => handlePageChange("urunler")}
                >
                  Geri Dön
                </Button>
              )}
            </div>
          </div>
        </div>
        {activePage === "urunler" ? (
          <div className="table-responsive text-center">
            <div className="m-3 px-5">
              <h4>Ürün Arayın</h4>
              <Form onSubmit={handleSearch}>
                <Form.Control
                  type="search"
                  placeholder="Ürün Arayın"
                  className="me-2"
                  aria-label="Search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="d-flex justify-content-center gap-2 m-2">
                  <Button type="submit" variant="dark" size="sm" className="px-4">
                    Ara
                  </Button>
                  {searchProducts.length > 0 && (
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      onClick={() => setSearchProducts([])}
                    >
                      Aramayı Temizle
                    </Button>
                  )}
                </div>
              </Form>
            </div>

            {/* Pazaryeri Filtreleri ve Toplu Gönderim Barı */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light border rounded p-2 mb-2 text-start">
              <div className="d-flex flex-wrap gap-1 align-items-center">
                <span className="small fw-semibold me-1">Pazaryeri Filtresi:</span>
                {[
                  { key: "all", label: "Tümü" },
                  { key: "ty_none", label: "Trendyol'da Yok" },
                  { key: "ty_active", label: "Trendyol Aktif" },
                  { key: "hb_none", label: "HB'de Yok" },
                  { key: "hb_active", label: "HB Aktif" },
                  { key: "failed", label: "Hatalılar" },
                ].map((f) => (
                  <Button
                    key={f.key}
                    size="sm"
                    variant={mpFilter === f.key ? "dark" : "outline-secondary"}
                    onClick={() => setMpFilter(f.key)}
                  >
                    {f.label}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="outline-info"
                  onClick={() => fetchListingStatuses(baseList)}
                >
                  Durumları Yenile
                </Button>
              </div>

              {selectedRows.length > 0 && (
                <div className="d-flex flex-wrap gap-2 align-items-center">
                  <Badge bg="primary">{selectedRows.length} ürün seçildi</Badge>
                  <Button
                    size="sm"
                    variant="warning"
                    disabled={bulkPublishing}
                    onClick={() => handleBulkPublish(MARKETPLACES.TRENDYOL)}
                  >
                    {bulkPublishing ? "Gönderiliyor..." : "Trendyol'a Gönder"}
                  </Button>
                  <Button
                    size="sm"
                    variant="success"
                    disabled={bulkPublishing}
                    onClick={() => handleBulkPublish(MARKETPLACES.HEPSIBURADA)}
                  >
                    {bulkPublishing ? "Gönderiliyor..." : "Hepsiburada'ya Gönder"}
                  </Button>
                </div>
              )}
            </div>

            <DataTable
              title="Ürünler"
              columns={columns}
              data={filteredProducts}
              pagination
              selectableRows
              clearSelectedRows={toggleCleared}
              onSelectedRowsChange={({ selectedRows: rows }) =>
                setSelectedRows(rows)
              }
              paginationComponentOptions={paginationOptions}
              customStyles={customStyles}
              className="table table-striped table-sm p-1"
            />
          </div>
        ) : activePage === "urun-ekle" ? (
          <div>
            <FormCom handlePageChange={handlePageChange} />
          </div>
        ) : (
          <div>
            <UpFormCom
              productSlug={productSlug}
              handlePageChange={handlePageChange}
            />
          </div>
        )}

        <PhotoModal
          show={modalShow}
          handleClose={handleModalClose}
          imageUrl={selectedImage}
        />
        <ProductUpdateModal
          show={modalShow2}
          handleClose={handleModalClose2}
          productSlug={productSlug}
        />
        <BuldPriceUpdateModal
          show={modalShow3}
          handleClose={handleModalClose3}
        />
        <ProductMarketplaceModal
          show={mpModal.show}
          handleClose={() => setMpModal((prev) => ({ ...prev, show: false }))}
          product={mpModal.product}
          initialMarketplace={mpModal.marketplace}
          onUpdated={() => fetchListingStatuses(baseList)}
        />

        {/* Toplu Gönderim Sonuç Modalı */}
        <Modal
          show={Boolean(bulkResult)}
          onHide={() => setBulkResult(null)}
          size="lg"
          scrollable
        >
          <Modal.Header closeButton>
            <Modal.Title className="fs-5">
              Toplu Gönderim Sonucu (
              {MARKETPLACE_META[bulkResult?.marketplace]?.label})
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {bulkResult && (
              <>
                <div className="d-flex gap-2 mb-3">
                  <Badge bg="secondary">Toplam: {bulkResult.total}</Badge>
                  <Badge bg="success">
                    Başarılı: {bulkResult.succeeded?.length || 0}
                  </Badge>
                  <Badge bg="danger">
                    Hatalı: {bulkResult.failed?.length || 0}
                  </Badge>
                </div>

                {bulkResult.failed?.length > 0 && (
                  <>
                    <h6 className="fw-bold text-danger">Hatalı Ürünler</h6>
                    <Table size="sm" bordered className="small">
                      <thead>
                        <tr>
                          <th>Ürün ID</th>
                          <th>Hata</th>
                          <th>Detay</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkResult.failed.map((f, idx) => (
                          <tr key={idx}>
                            <td>{f.productId}</td>
                            <td>{f.message}</td>
                            <td>
                              {Array.isArray(f.details)
                                ? f.details.join(" | ")
                                : f.details
                                ? String(f.details)
                                : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </>
                )}
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setBulkResult(null)}
            >
              Kapat
            </Button>
          </Modal.Footer>
        </Modal>
      </main>
    </div>
  );
}

export default ProductsCom;
