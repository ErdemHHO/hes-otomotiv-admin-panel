import { toast } from "react-toastify";
import { MARKETPLACE_META } from "../constants/marketplace";

/** Ürün işleminden sonra stok/fiyatın hangi pazaryerlerine gittiğini bildirir. */
export function notifyMarketplaceSync(sync) {
  if (sync?.error) toast.error(sync.error);
  if (sync?.queued?.length) {
    const names = sync.queued.map((mp) => MARKETPLACE_META[mp]?.label || mp).join(" ve ");
    toast.info(`Stok/fiyat değişikliği şuralara iletiliyor: ${names}.`);
  }
}
