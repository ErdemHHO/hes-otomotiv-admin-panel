import React, { useCallback } from "react";

import * as api from "../../api/index.js";
import { useApi } from "../../hooks/useApi";
import CrudPage from "../crud/CrudPage";
import FormCom from "./FormCom";
import UpFormModal from "./UpFormModal";

const columns = [
  { key: "name", header: "Ad soyad", render: (a) => <strong>{`${a.name || ""} ${a.surname || ""}`.trim()}</strong> },
  { key: "email", header: "E-posta", render: (a) => a.email },
  {
    key: "role",
    header: "Yetki",
    render: (a) => (
      <span className={`tag ${a.isSuperAdmin ? "tag-red" : "tag-gray"}`}>{a.isSuperAdmin ? "Süper admin" : "Admin"}</span>
    ),
  },
];

const getLabel = (a) => `${a.name || ""} ${a.surname || ""}`.trim() || a.email;
const searchText = (a) => `${a.name} ${a.surname} ${a.email}`;

function AdminsCom() {
  const { data, loading, error, reload } = useApi(api.adminleriGetir);
  const remove = useCallback((row) => api.adminSil(row._id), []);

  return (
    <CrudPage
      title="Adminler"
      description="Panele giriş yapabilen kullanıcılar."
      singular="Admin"
      rows={data?.admins}
      loading={loading}
      error={error}
      onReload={reload}
      columns={columns}
      getLabel={getLabel}
      searchText={searchText}
      onDelete={remove}
      renderAdd={(close) => <FormCom handlePageChange={close} />}
      editWrapped={false}
      renderEdit={(row, close) => <UpFormModal show adminId={row._id} handleClose={close} />}
    />
  );
}

export default AdminsCom;
