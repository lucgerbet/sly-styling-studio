const ADMIN_KEY_STORAGE = 'sly-styling-studio-admin-key';

export function getAdminKey() {
  return localStorage.getItem(ADMIN_KEY_STORAGE) || '';
}

export function setAdminKey(key) {
  localStorage.setItem(ADMIN_KEY_STORAGE, key);
}

async function request(path, { method = 'GET', body, admin = false, isForm = false } = {}) {
  const headers = {};
  if (admin) headers['X-Admin-Key'] = getAdminKey();
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });

  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// Admin — Designs
export const listDesigns = (q) => request(`/designs${q ? `?q=${encodeURIComponent(q)}` : ''}`, { admin: true });
export const getDesign = (id) => request(`/designs/${id}`, { admin: true });
export const createDesign = (form) => request('/designs', { method: 'POST', body: form, admin: true, isForm: true });
export const updateDesign = (id, payload) => request(`/designs/${id}`, { method: 'PATCH', body: payload, admin: true });
export const updateDesignPhoto = (id, form) => request(`/designs/${id}/photo`, { method: 'PATCH', body: form, admin: true, isForm: true });
export const deleteDesign = (id) => request(`/designs/${id}`, { method: 'DELETE', admin: true });

// Admin — Fabrics
export const listFabrics = (q) => request(`/fabrics${q ? `?q=${encodeURIComponent(q)}` : ''}`, { admin: true });
export const getFabric = (id) => request(`/fabrics/${id}`, { admin: true });
export const createFabric = (form) => request('/fabrics', { method: 'POST', body: form, admin: true, isForm: true });
export const updateFabric = (id, payload) => request(`/fabrics/${id}`, { method: 'PATCH', body: payload, admin: true });
export const updateFabricPhoto = (id, form) => request(`/fabrics/${id}/photo`, { method: 'PATCH', body: form, admin: true, isForm: true });
export const deleteFabric = (id) => request(`/fabrics/${id}`, { method: 'DELETE', admin: true });

// Admin — SKUs (design × fabric)
export const listSkus = (q) => request(`/skus${q ? `?q=${encodeURIComponent(q)}` : ''}`, { admin: true });
export const getSku = (id) => request(`/skus/${id}`, { admin: true });
export const createSku = (payload) => request('/skus', { method: 'POST', body: payload, admin: true });
export const importSku = (form) => request('/skus/import', { method: 'POST', body: form, admin: true, isForm: true });
export const updateSku = (id, payload) => request(`/skus/${id}`, { method: 'PATCH', body: payload, admin: true });
export const generateSku = (id, angle = 'front') => request(`/skus/${id}/generate`, { method: 'POST', body: { angle }, admin: true });
export const uploadSkuImage = (id, form) => request(`/skus/${id}/image`, { method: 'PATCH', body: form, admin: true, isForm: true });
export const deleteSku = (id) => request(`/skus/${id}`, { method: 'DELETE', admin: true });

// Admin — Mannequins (model/mannequin base photos to dress a Look onto)
export const listMannequins = (q) => request(`/mannequins${q ? `?q=${encodeURIComponent(q)}` : ''}`, { admin: true });
export const createMannequin = (form) => request('/mannequins', { method: 'POST', body: form, admin: true, isForm: true });
export const updateMannequin = (id, payload) => request(`/mannequins/${id}`, { method: 'PATCH', body: payload, admin: true });
export const deleteMannequin = (id) => request(`/mannequins/${id}`, { method: 'DELETE', admin: true });
export const createMannequinFromImage = (payload) => request('/mannequins/from-image', { method: 'POST', body: payload, admin: true });

// Admin — Looks (multi-SKU worn render)
export const listLooks = (q) => request(`/looks${q ? `?q=${encodeURIComponent(q)}` : ''}`, { admin: true });
export const getLook = (id) => request(`/looks/${id}`, { admin: true });
export const createLook = (payload) => request('/looks', { method: 'POST', body: payload, admin: true });
export const updateLook = (id, payload) => request(`/looks/${id}`, { method: 'PATCH', body: payload, admin: true });
export const generateLook = (id, angle = 'front') => request(`/looks/${id}/generate`, { method: 'POST', body: { angle }, admin: true });
export const uploadLookImage = (id, form) => request(`/looks/${id}/image`, { method: 'PATCH', body: form, admin: true, isForm: true });
export const deleteLook = (id) => request(`/looks/${id}`, { method: 'DELETE', admin: true });

// Admin — Showrooms
export const listShowrooms = () => request('/showrooms', { admin: true });
export const createShowroom = (payload) => request('/showrooms', { method: 'POST', body: payload, admin: true });
export const getShowroomDetail = (id) => request(`/showrooms/${id}/detail`, { admin: true });
export const updateShowroom = (id, payload) => request(`/showrooms/${id}`, { method: 'PATCH', body: payload, admin: true });
export const updateShowroomStylistPhoto = (id, form) => request(`/showrooms/${id}/stylist-photo`, { method: 'PATCH', body: form, admin: true, isForm: true });
export const deleteShowroom = (id) => request(`/showrooms/${id}`, { method: 'DELETE', admin: true });

// Admin — Leads inbox
export const listInterests = () => request('/interests', { admin: true });
export const updateInterestStatus = (id, status) => request(`/interests/${id}`, { method: 'PATCH', body: { status }, admin: true });

// Public — client-facing showroom
export const getShowroomBySlug = (slug) => request(`/showrooms/by-slug/${slug}`);
export const submitInterest = (slug, payload) => request(`/showrooms/by-slug/${slug}/interests`, { method: 'POST', body: payload });
