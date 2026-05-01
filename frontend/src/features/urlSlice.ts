import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { api } from "../api";

export interface ShortUrlResponse {
  shortCode: string;
  shortUrl: string;
  longUrl: string;
}

export interface UrlStats {
  shortCode: string;
  longUrl: string;
  createdAt: string;
  clickCount: number;
  lastAccessedAt?: string;
}

interface UrlState {
  loading: boolean;
  error: string | null;
  latestShortUrl: ShortUrlResponse | null;
  latestStats: UrlStats | null;
}

const initialState: UrlState = {
  loading: false,
  error: null,
  latestShortUrl: null,
  latestStats: null
};

export const createShortUrl = createAsyncThunk<
  ShortUrlResponse,
  string,
  { rejectValue: string }
>("url/createShortUrl", async (longUrl, { rejectWithValue }) => {
  try {
    const res = await api.post<ShortUrlResponse>("/shorten", { longUrl });
    return res.data;
  } catch (err: any) {
    const message =
      err.response?.data?.message || err.message || "Failed to create short URL";
    return rejectWithValue(message);
  }
});

export const fetchStats = createAsyncThunk<
  UrlStats,
  string,
  { rejectValue: string }
>("url/fetchStats", async (shortCode, { rejectWithValue }) => {
  try {
    const res = await api.get<UrlStats>(`/stats/${shortCode}`);
    return res.data;
  } catch (err: any) {
    const message =
      err.response?.data?.message || err.message || "Failed to load stats";
    return rejectWithValue(message);
  }
});

const urlSlice = createSlice({
  name: "url",
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    clearStats(state) {
      state.latestStats = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(createShortUrl.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.latestShortUrl = null;
      })
      .addCase(
        createShortUrl.fulfilled,
        (state, action: PayloadAction<ShortUrlResponse>) => {
          state.loading = false;
          state.latestShortUrl = action.payload;
        }
      )
      .addCase(createShortUrl.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Unknown error";
      })
      .addCase(fetchStats.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.latestStats = null;
      })
      .addCase(fetchStats.fulfilled, (state, action: PayloadAction<UrlStats>) => {
        state.loading = false;
        state.latestStats = action.payload;
      })
      .addCase(fetchStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Unknown error";
      });
  }
});

export const { clearError, clearStats } = urlSlice.actions;
export default urlSlice.reducer;
