import { createAsyncThunk } from "@reduxjs/toolkit";
import { getWishlistRequest, addToWishlistRequest, removeFromWishlistRequest } from "../../api/wishlistApi";

// Pulls the server-side wishlist (only meaningful once logged in — the
// backend route requires auth) and hydrates local state with it.
export const fetchWishlist = createAsyncThunk("wishlist/fetch", async (_, thunkAPI) => {
  try {
    const response = await getWishlistRequest();
    return response.data.data; // array of full product rows
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response?.data || { message: "Failed to fetch wishlist" });
  }
});

// Adds or removes based on current state, and persists it server-side for
// logged-in users. Guests fall back to the existing local-only toggle
// (see wishlistSlice's plain `toggleWishlist` reducer) since the backend
// has no concept of a guest wishlist.
export const toggleWishlistThunk = createAsyncThunk(
  "wishlist/toggle",
  async ({ productId, slug, isWishlisted }, thunkAPI) => {
    try {
      if (isWishlisted) {
        await removeFromWishlistRequest(productId);
      } else {
        await addToWishlistRequest(productId);
      }
      return { slug, isWishlisted };
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data || { message: "Failed to update wishlist" });
    }
  }
);

export const removeFromWishlistThunk = createAsyncThunk(
  "wishlist/removeOne",
  async ({ productId, slug }, thunkAPI) => {
    try {
      await removeFromWishlistRequest(productId);
      return { slug };
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data || { message: "Failed to remove from wishlist" });
    }
  }
);
