import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import App from './App.jsx';
import { resolveApiBaseUrl } from './services/api.js';
import LoginPage from './pages/LoginPage.jsx';
import ResourcesPage from './pages/ResourcesPage.jsx';
import BookingFormPage from './pages/BookingFormPage.jsx';
import AIAdvisorPage from './pages/AIAdvisorPage.jsx';
import StatusBadge from './components/StatusBadge.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import * as endpoints from './services/endpoints.js';

vi.mock('./services/endpoints.js', () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    requestOtp: vi.fn(),
    verifyOtp: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateMe: vi.fn(),
  },
  resourcesApi: {
    list: vi.fn(),
    get: vi.fn(),
  },
  bookingsApi: {
    list: vi.fn(),
    create: vi.fn(),
    checkConflicts: vi.fn(),
  },
  advisorApi: {
    recommend: vi.fn(),
  },
  notificationsApi: {
    list: vi.fn().mockResolvedValue({ notifications: [], unreadCount: 0 }),
  },
  analyticsApi: {
    overview: vi.fn(),
    auditLogs: vi.fn(),
  },
  usersApi: {
    list: vi.fn(),
    update: vi.fn(),
  },
}));

function renderWithProviders(ui) {
  return render(
    <ToastProvider>
      <AuthProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

describe('CampusSlot Pro Frontend Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders Landing Page headline', () => {
    render(<App />);
    expect(
      screen.getByText(/Smart Campus Resource Booking Without Scheduling Conflicts/i)
    ).toBeInTheDocument();
  });

  it('normalizes VITE_API_BASE_URL with or without trailing /api', () => {
    expect(resolveApiBaseUrl('')).toBe('/api');
    expect(resolveApiBaseUrl('https://campusslot-api.vercel.app')).toBe(
      'https://campusslot-api.vercel.app/api'
    );
    expect(resolveApiBaseUrl('https://campusslot-api.vercel.app/api/')).toBe(
      'https://campusslot-api.vercel.app/api'
    );
  });

  it('validates Login form email and password before submitting', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid university email/i);

    await user.type(screen.getByLabelText(/university email/i), 'student@campusslot.edu');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your password/i);
    expect(endpoints.authApi.login).not.toHaveBeenCalled();
  });

  it('supports Login with OTP flow on LoginPage', async () => {
    const user = userEvent.setup();
    endpoints.authApi.requestOtp.mockResolvedValueOnce({
      message: 'OTP sent',
      devOtp: '123456',
    });
    endpoints.authApi.verifyOtp.mockResolvedValueOnce({
      token: 'jwt-token',
      user: { id: 'u1', name: 'Riya', email: 'student@campusslot.edu', role: 'STUDENT' },
    });

    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /login with otp/i }));
    await user.type(screen.getByLabelText(/university email/i), 'student@campusslot.edu');
    await user.click(screen.getByRole('button', { name: /send 6-digit otp/i }));

    expect(await screen.findByText('123456')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /auto-fill/i }));
    await user.click(screen.getByRole('button', { name: /verify otp & sign in/i }));

    await waitFor(() =>
      expect(endpoints.authApi.verifyOtp).toHaveBeenCalledWith({
        email: 'student@campusslot.edu',
        otp: '123456',
      })
    );
  });

  it('searches resources and displays matching cards or empty state', async () => {
    const user = userEvent.setup();
    endpoints.resourcesApi.list
      .mockResolvedValueOnce({
        resources: [
          {
            id: 'r-1',
            name: 'CS Lab 101',
            type: 'COMPUTER_LAB',
            building: 'Turing Block',
            floor: 1,
            capacity: 48,
            equipment: ['projector', 'workstations'],
            requiresApproval: true,
            isAvailable: true,
          },
        ],
      })
      .mockResolvedValueOnce({ resources: [] });

    renderWithProviders(<ResourcesPage />);
    expect(await screen.findByText('CS Lab 101')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/keyword/i), 'NonExistentRoom');
    await user.click(screen.getByRole('button', { name: /search resources/i }));

    expect(await screen.findByText(/no matching resources found/i)).toBeInTheDocument();
  });

  it('validates Booking form title and capacity before submission', async () => {
    const user = userEvent.setup();
    endpoints.resourcesApi.list.mockResolvedValueOnce({
      resources: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Meeting Room M-1',
          type: 'MEETING_ROOM',
          capacity: 14,
          requiresApproval: false,
        },
      ],
    });

    renderWithProviders(<BookingFormPage />);
    await waitFor(() => expect(endpoints.resourcesApi.list).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: /submit booking/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 3 characters/i);
    expect(endpoints.bookingsApi.create).not.toHaveBeenCalled();
  });

  it('renders booking status badges for all lifecycle states', () => {
    const { rerender } = render(<StatusBadge status="PENDING" />);
    expect(screen.getByText('Pending Approval')).toBeInTheDocument();

    rerender(<StatusBadge status="CONFIRMED" />);
    expect(screen.getByText('Confirmed')).toBeInTheDocument();

    rerender(<StatusBadge status="REJECTED" />);
    expect(screen.getByText('Rejected')).toBeInTheDocument();

    rerender(<StatusBadge status="CANCELLED" />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });

  it('displays validation and API error states on AI Smart Resource Advisor', async () => {
    const user = userEvent.setup();
    endpoints.advisorApi.recommend.mockRejectedValueOnce({
      response: { data: { error: { message: 'AI rate limit reached' } } },
    });

    renderWithProviders(<AIAdvisorPage />);

    // Short prompt validation
    await user.type(screen.getByLabelText(/describe what you need/i), 'lab');
    await user.click(screen.getByRole('button', { name: /find matching resources/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 5 characters/i);

    // Valid prompt triggering API error
    await user.clear(screen.getByLabelText(/describe what you need/i));
    await user.type(
      screen.getByLabelText(/describe what you need/i),
      'Need a computer lab for 40 students tomorrow 10 AM to 1 PM'
    );
    await user.click(screen.getByRole('button', { name: /find matching resources/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/AI rate limit reached/i);
  });
});
