import useModalStore from '@/store/modalStore';
import { ApiError } from '@/utils/ApiError';
import {
  clearAuthSession,
  getAuthSnapshot,
  restoreAuthSession,
} from '@/lib/auth/session-store';

// 순환 참조 방지를 위한 lazy import
async function getAuthApi() {
  const { AuthApi } = await import('@/api/auth/auth.api');
  return AuthApi;
}

const isAbortError = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  error.name === 'AbortError';

const serializeBody = (data?: any) => {
  if (data instanceof FormData) return data;
  return data ? JSON.stringify(data) : undefined;
};

interface ApiClientOptions extends RequestInit {
  responseType?: 'json' | 'event-stream';
  authRequired?: boolean; // 인증 토큰 사용 여부 (기본: true)
  baseUrl?: 'bottle-api' | 'api' | 'bottle-api/v2'; // API 기본 경로 (기본: 'bottle-api')
  cache?: RequestCache; // 캐시 정책 (기본: 'no-store')
}

class ApiClient {
  private readonly defaultOptions: RequestInit = {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
    },
  };

  /**
   * API 요청을 수행하는 메인 메서드
   */
  async request<T = any>(
    endpoint: string,
    options: ApiClientOptions = {},
    retryCount = 0,
  ): Promise<T> {
    const {
      responseType = 'json',
      authRequired = true,
      baseUrl = 'bottle-api',
      cache = 'no-store',
      ...fetchOptions
    } = options;

    const headers = new Headers(fetchOptions.headers);

    const isStream = responseType === 'event-stream';
    if (isStream) headers.set('Accept', 'text/event-stream');

    let { status, session } = getAuthSnapshot();

    if (authRequired && status === 'loading') {
      session = await restoreAuthSession();
      status = getAuthSnapshot().status;
    }

    if (authRequired) {
      if (!session?.accessToken) {
        const { handleLoginState } = useModalStore.getState();
        handleLoginState(true);
        throw new Error('Authentication required');
      }
    }

    if (session?.accessToken) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
    }

    // multipart 경계(boundary)는 브라우저만 알 수 있으므로 FormData에는 Content-Type을 지정하지 않는다.
    if (
      !headers.has('Content-Type') &&
      !(fetchOptions.body instanceof FormData)
    ) {
      headers.set('Content-Type', 'application/json');
    }

    const version = baseUrl === 'bottle-api/v2' ? '/v2' : '/v1';
    const finalBaseUrl = baseUrl.startsWith('bottle-api')
      ? 'bottle-api'
      : baseUrl;

    const requestUrl = `/${finalBaseUrl}${version}${endpoint}`;

    const requestOptions: RequestInit = {
      ...this.defaultOptions,
      ...fetchOptions,
      cache,
      headers,
    };

    try {
      const response = await fetch(requestUrl, requestOptions);

      if (isStream && response.ok) return response as T;

      let result;
      try {
        result = await response.json();
      } catch {
        result = null;
      }

      if (!response.ok) {
        if (result?.code === 403 && retryCount < 1 && authRequired && session) {
          // 계정이 바뀐 뒤에 이전 사진이나 요청을 새 계정으로 보내지 않는다.
          const userId = session.user.userId;
          const accountChanged = () =>
            getAuthSnapshot().session?.user.userId !== userId;
          const staleRequest = () => new ApiError('Account changed', response);
          try {
            // 세션 갱신이 성공하면 메모리 세션도 함께 갱신된다.
            const AuthApi = await getAuthApi();
            if (accountChanged()) throw staleRequest();
            await AuthApi.client.renewToken();
            if (accountChanged()) throw staleRequest();

            // 스트림은 사진 한 장당 한 번만 전송하고 갱신한 토큰은 다음 요청에 쓴다.
            if (!isStream)
              return this.request<T>(endpoint, options, retryCount + 1);
          } catch (refreshError) {
            if (accountChanged() && getAuthSnapshot().session)
              throw staleRequest();
            console.error('Token refresh failed:', refreshError);
            clearAuthSession();
            throw new ApiError(
              'Token refresh failed',
              (refreshError as ApiError)?.response || response,
            );
          }
        }

        const errorMessage =
          result?.errors?.[0]?.message ||
          result?.message ||
          'API request failed';
        throw new ApiError(
          errorMessage,
          response,
          result?.errors?.[0]?.code,
          result?.meta,
        );
      }

      return result;
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }

      if (error instanceof ApiError) {
        throw error;
      }

      console.error('API Client Error:', error);
      throw new Error('Network error occurred');
    }
  }
  /**
   * GET 요청
   */
  async get<T = any>(
    endpoint: string,
    options: Omit<ApiClientOptions, 'method'> = {},
  ): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  /**
   * POST 요청
   */
  async post<T = any>(
    endpoint: string,
    data?: any,
    options: Omit<ApiClientOptions, 'method' | 'body'> = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: serializeBody(data),
    });
  }

  /**
   * PUT 요청
   */
  async put<T = any>(
    endpoint: string,
    data?: any,
    options: Omit<ApiClientOptions, 'method' | 'body'> = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * PATCH 요청
   */
  async patch<T = any>(
    endpoint: string,
    data?: any,
    options: Omit<ApiClientOptions, 'method' | 'body'> = {},
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * DELETE 요청
   */
  async delete<T = any>(
    endpoint: string,
    options: Omit<ApiClientOptions, 'method'> = {},
  ): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

// 싱글톤 인스턴스 생성 및 내보내기
export const apiClient = new ApiClient();
