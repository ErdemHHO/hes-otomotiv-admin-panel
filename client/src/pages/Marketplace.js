import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../components/dashboard/Navbar";
import Sidebar from "../components/dashboard/Sidebar";
import MarketplaceCom from "../components/marketplace/MarketplaceCom";

function Marketplace() {
  const [user] = useState(JSON.parse(localStorage.getItem("adminProfile")));
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate("/signin");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <Navbar />
      <Sidebar />
      <MarketplaceCom />
    </div>
  );
}

export default Marketplace;
