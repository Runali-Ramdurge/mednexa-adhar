import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Package } from 'lucide-react';
import { PasswordField } from '../components/common/PasswordField';
import { PasswordStrength, assessPassword } from '../components/common/PasswordStrength';

describe('Common UI Components', () => {
  it('renders Badge with custom variant and text', () => {
    render(<Badge variant="emerald">In Stock</Badge>);
    const badge = screen.getByText('In Stock');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-emerald-700');
  });

  it('renders Badge with default variant', () => {
    render(<Badge>Default Text</Badge>);
    const badge = screen.getByText('Default Text');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-slate-700');
  });

  it('renders EmptyState with title, description, and action button', () => {
    const handleAction = vi.fn();
    render(
      <EmptyState
        icon={Package}
        title="No Orders Found"
        description="You have not placed any medicine orders yet."
        actionText="Shop Now"
        onAction={handleAction}
      />
    );

    expect(screen.getByText('No Orders Found')).toBeInTheDocument();
    expect(screen.getByText('You have not placed any medicine orders yet.')).toBeInTheDocument();
    const button = screen.getByText('Shop Now');
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(handleAction).toHaveBeenCalledTimes(1);
  });

  it('renders Button component with children and handles clicks', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Submit Order</Button>);
    const btn = screen.getByRole('button', { name: /submit order/i });
    expect(btn).toBeInTheDocument();

    fireEvent.click(btn);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables Button when loading and shows spinner', () => {
    render(<Button loading>Processing</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    expect(btn.querySelector('.animate-spin')).toBeInTheDocument();
  });

  it('toggles password visibility without changing the value', () => {
    render(<PasswordField label="Password" value="Secret@12345" onChange={() => {}} />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('Secret@12345');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('reports password strength and actionable guidance', () => {
    expect(assessPassword('abc').strength).toBe('Weak');
    expect(assessPassword('StrongPassword@123').strength).toBe('Strong');
    render(<PasswordStrength password="abc" />);
    expect(screen.getByText('Weak')).toBeInTheDocument();
    expect(screen.getByText(/Use at least 8 characters/i)).toBeInTheDocument();
  });
});
