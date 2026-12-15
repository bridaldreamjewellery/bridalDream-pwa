// Vite only exposes BRIDAL_DREAM_* variables if vite.config.js has:
//   envPrefix: ["VITE_", "BRIDAL_DREAM_"]

function required(key, value) {
  if (!value) {
    console.error(`[env] ${key} is missing. Add it to your .env file and restart the dev server.`);
    return "";
  }
  return String(value);
}

const salesTableId = required("BRIDAL_DREAM_SALES_TABLE_ID", import.meta.env.BRIDAL_DREAM_SALES_TABLE_ID);

const envVars = {
  projectId: required("BRIDAL_DREAM_PROJECT_ID", import.meta.env.BRIDAL_DREAM_PROJECT_ID),
  projectEndPoint: required("BRIDAL_DREAM_PROJECT_ENDPOINT", import.meta.env.BRIDAL_DREAM_PROJECT_ENDPOINT),
  databaseId: required("BRIDAL_DREAM_DATABASE_ID", import.meta.env.BRIDAL_DREAM_DATABASE_ID),
  bucketId: required("BRIDAL_DREAM_BUCKET_ID", import.meta.env.BRIDAL_DREAM_BUCKET_ID),
  products_tableId: required("BRIDAL_DREAM_PRODUCTS_TABLE_ID", import.meta.env.BRIDAL_DREAM_PRODUCTS_TABLE_ID),
  sales_tableId: salesTableId,
  orders_tableId: required("BRIDAL_DREAM_ORDERS_TABLE_ID", import.meta.env.BRIDAL_DREAM_ORDERS_TABLE_ID),
  shop_sales_tableId: salesTableId,
};

export default envVars;
