const e = import.meta.env;

const env = {
  endpoint:
    e.BRIDAL_DREAM_PROJECT_ENDPOINT ||
    e.BRIDAL_DREAM_ENDPOINT ||
    "https://cloud.appwrite.io/v1",
  projectId: e.BRIDAL_DREAM_PROJECT_ID,
  databaseId: e.BRIDAL_DREAM_DATABASE_ID,
  bucketId: e.BRIDAL_DREAM_BUCKET_ID,
  tables: {
    products: e.BRIDAL_DREAM_PRODUCTS_TABLE_ID,
    sales: e.BRIDAL_DREAM_SALES_TABLE_ID,
    orders: e.BRIDAL_DREAM_ORDERS_TABLE_ID,
    shop_sales: e.BRIDAL_DREAM_SHOP_SALES_TABLE_ID,
  },
};

export default env;
