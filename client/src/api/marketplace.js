import { API } from "./index";

const MP_BASE = "/api/marketplace";

export const getMarketplaceConfig = () => API.get(`${MP_BASE}/config`);

export const listMarketplaceCategories = (mp, { q = "", refresh = false } = {}) =>
  API.get(`${MP_BASE}/${mp}/categories`, {
    params: {
      ...(q ? { q } : {}),
      ...(refresh ? { refresh: "true" } : {}),
    },
  });

export const listCategoryAttributes = (mp, categoryId, { refresh = false } = {}) =>
  API.get(`${MP_BASE}/${mp}/categories/${categoryId}/attributes`, {
    params: refresh ? { refresh: "true" } : undefined,
  });

export const listCategoryAttributeValues = (mp, categoryId, attributeId) =>
  API.get(
    `${MP_BASE}/${mp}/categories/${categoryId}/attributes/${encodeURIComponent(
      attributeId
    )}/values`
  );

export const searchTrendyolBrands = (name) =>
  API.get(`${MP_BASE}/trendyol/brands`, { params: { name } });

export const listTrendyolOrigins = (refresh = false) =>
  API.get(`${MP_BASE}/trendyol/origins`, {
    params: refresh ? { refresh: "true" } : undefined,
  });

export const getMappings = ({ marketplace, type } = {}) =>
  API.get(`${MP_BASE}/mappings`, {
    params: {
      ...(marketplace ? { marketplace } : {}),
      ...(type ? { type } : {}),
    },
  });

export const upsertMapping = (payload) => API.put(`${MP_BASE}/mappings`, payload);

export const bulkSaveMappings = (mappings) =>
  API.put(`${MP_BASE}/mappings/bulk`, { mappings });

export const deleteMapping = (id) => API.delete(`${MP_BASE}/mappings/${id}`);

export const getMappingsStatus = (mp) => API.get(`${MP_BASE}/${mp}/mappings/status`);

export const runAutoMatchMappings = (mp, { types, apply = false } = {}) =>
  API.post(`${MP_BASE}/${mp}/mappings/auto-match`, {
    ...(types ? { types } : {}),
    apply,
  });

export const getListingsStatus = (productIds = []) =>
  API.get(`${MP_BASE}/listings`, {
    params: { productIds: productIds.join(",") },
  });

export const getListingDetail = (productId) =>
  API.get(`${MP_BASE}/listings/${productId}`);

export const updateListingDraft = (productId, mp, settings) =>
  API.put(`${MP_BASE}/listings/${productId}/${mp}`, settings);

export const previewProductListing = (productId, mp, settings = {}) =>
  API.post(`${MP_BASE}/listings/${productId}/${mp}/preview`, settings);

export const publishProductListing = (productId, mp) =>
  API.post(`${MP_BASE}/listings/${productId}/${mp}/publish`);

export const refreshProductListing = (productId, mp) =>
  API.post(`${MP_BASE}/listings/${productId}/${mp}/refresh`);

export const bulkPublishProducts = (mp, productIds = []) =>
  API.post(`${MP_BASE}/${mp}/publish`, { productIds });

export const getMarketplaceOrders = (range) => API.get(`${MP_BASE}/orders`, { params: { range } });

export const getNewOrderCount = () => API.get(`${MP_BASE}/orders/new-count`);

export const refreshMarketplaceOrders = () => API.post(`${MP_BASE}/orders/refresh`);

export const getListingsSummary = () => API.get(`${MP_BASE}/summary`);

export const getAllListingStatuses = () => API.get(`${MP_BASE}/listings-all`);

export const uploadMarketplaceImages = (files = []) => {
  const fd = new FormData();
  files.forEach((f) => fd.append("images", f));
  return API.post(`${MP_BASE}/images`, fd);
};
