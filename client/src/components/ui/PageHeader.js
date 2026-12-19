import React from "react";

function PageHeader({ title, description, children }) {
  return (
    <div className="page-header">
      <div>
        <h2 className="page-title">{title}</h2>
        {description && <p className="page-sub">{description}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

export default React.memo(PageHeader);
