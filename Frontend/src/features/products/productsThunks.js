import { createAsyncThunk } from "@reduxjs/toolkit";
import { fetchProductsRequest, fetchProductBySlugRequest } from "../../api/productsApi";

export const fetchProducts = createAsyncThunk("products/fetchAll", async (_, thunkAPI) => {
  try {
    const response = await fetchProductsRequest();
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response?.data || { message: "Failed to fetch products" });
  }
});

export const fetchProductBySlug = createAsyncThunk("products/fetchBySlug", async (slug, thunkAPI) => {
  try {
    const response = await fetchProductBySlugRequest(slug);
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response?.data || { message: "Failed to fetch product" });
  }
});
