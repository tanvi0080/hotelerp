import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { WarningAmber } from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { KeyboardShortcutsDialog } from '../components/common/KeyboardShortcutsDialog';

export interface ShortcutDefinition {
  keys: string;
  label: string;
  path?: string;
  permission?: string;
}

export const GLOBAL_SHORTCUTS: ShortcutDefinition[] = [
  { keys: 'Ctrl + D', label: 'Open Dashboard / Home', path: '/', permission: 'DASHBOARD_VIEW' },
  { keys: 'Ctrl + B', label: 'Open Production Billing', path: '/production-invoices', permission: 'PRODUCTION_VIEW' },
  { keys: 'Ctrl + Shift + B', label: 'Open Billing History', path: '/invoices' },
  { keys: 'Ctrl + S', label: 'Open Worker Management', path: '/workers', permission: 'EXPENSE_MANAGE' },
  { keys: 'Ctrl + E', label: 'Open Expense Management', path: '/expenses', permission: 'EXPENSE_MANAGE' },
  { keys: 'Ctrl + C', label: 'Open Customer Management', path: '/customers', permission: 'CUSTOMER_MANAGE' },
  { keys: 'Ctrl + Shift + D', label: 'Open Daily Sales Report', path: '/reports/daily-sales', permission: 'REPORTS_VIEW' },
  { keys: 'Ctrl + A', label: 'Open Alerts & Notifications', path: '/alerts', permission: 'ALERTS_VIEW' },
  { keys: 'Ctrl + O', label: 'Open Add / New form on current page' },
  { keys: 'Esc', label: 'Close modal / dropdown or go back' },
  { keys: 'Backspace', label: 'Go back (when not typing)' },
  { keys: '?', label: 'Show Keyboard Shortcuts' },
];

interface ShortcutContextValue {
  openHelp: () => void;
  closeHelp: () => void;
  setDirtyForm: (formId: string, isDirty: boolean) => void;
  hasUnsavedChanges: boolean;
  guardedNavigate: (target: string | number) => void;
  registerNewAction: (handler: (() => void) | null) => void;
}

const ShortcutContext = createContext<ShortcutContextValue>({
  openHelp: () => {},
  closeHelp: () => {},
  setDirtyForm: () => {},
  hasUnsavedChanges: false,
  guardedNavigate: () => {},
  registerNewAction: () => {},
});

const isEditableElement = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable) return true;
  const role = el.getAttribute('role');
  if (role === 'textbox' || role === 'combobox' || role === 'searchbox') return true;
  if (el.closest('[contenteditable="true"]')) return true;
  return false;
};

const hasOpenOverlay = (): boolean => {
  return Boolean(
    document.querySelector(
      '.MuiModal-root, [role="dialog"], .MuiMenu-root, .MuiPopover-root, .MuiAutocomplete-popper'
    )
  );
};

const focusFirstFieldInNewForm = () => {
  window.setTimeout(() => {
    const dialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((item) => item.getClientRects().length > 0);
    const scope = dialog ?? document.querySelector<HTMLElement>('main');
    if (!scope) return;

    const firstField = scope.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), [role="combobox"]:not([aria-disabled="true"]), select:not([disabled])'
    );
    if (!firstField) return;
    firstField.focus();
    if (firstField.getAttribute('role') === 'combobox' || firstField.tagName === 'SELECT' || firstField.classList.contains('MuiSelect-select')) {
      firstField.click();
    }
  }, 80);
};

const moveToNextFormField = (current: HTMLElement) => {
  const scope = current.closest<HTMLElement>('[role="dialog"], form, tr');
  if (!scope) return false;

  const fields = Array.from(scope.querySelectorAll<HTMLElement>(
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), [role="combobox"]:not([aria-disabled="true"]), select:not([disabled])'
  )).filter((field) => field.getClientRects().length > 0 && field.tabIndex >= 0);
  const nextIndex = fields.indexOf(current) + 1;
  if (nextIndex <= 0 || nextIndex >= fields.length) return false;

  const next = fields[nextIndex];
  next.focus();
  if (next.getAttribute('role') === 'combobox' || next.tagName === 'SELECT' || next.classList.contains('MuiSelect-select')) next.click();
  return true;
};
export const ShortcutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, hasPermission } = useAuth();

  const [helpOpen, setHelpOpen] = useState(false);
  const dirtyFormsRef = useRef<Set<string>>(new Set());
  const newActionRef = useRef<(() => void) | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | number | null>(null);

  const registerNewAction = useCallback((handler: (() => void) | null) => {
    newActionRef.current = handler;
  }, []);

  const setDirtyForm = useCallback((formId: string, isDirty: boolean) => {
    const set = dirtyFormsRef.current;
    const had = set.has(formId);
    if (isDirty && !had) {
      set.add(formId);
      setHasUnsavedChanges(set.size > 0);
    } else if (!isDirty && had) {
      set.delete(formId);
      setHasUnsavedChanges(set.size > 0);
    }
  }, []);

  // Warn browser tab close/refresh when unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyFormsRef.current.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const performNavigate = useCallback(
    (target: string | number) => {
      if (typeof target === 'number') {
        navigate(target);
      } else if (location.pathname !== target) {
        navigate(target);
      }
    },
    [location.pathname, navigate]
  );

  const guardedNavigate = useCallback(
    (target: string | number) => {
      if (typeof target === 'string' && location.pathname === target) return;
      if (dirtyFormsRef.current.size > 0) {
        setPendingTarget(target);
        return;
      }
      performNavigate(target);
    },
    [location.pathname, performNavigate]
  );

  const confirmLeave = () => {
    const target = pendingTarget;
    dirtyFormsRef.current.clear();
    setHasUnsavedChanges(false);
    setPendingTarget(null);
    if (target !== null) {
      performNavigate(target);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Rule 10: prevent repeated firing while key is held down
      if (e.repeat) return;
      // Only active when authenticated (not on login/forgot-password)
      if (!user) return;
      // Do not interfere with Alt-based browser/OS shortcuts
      if (e.altKey) return;

      const isMod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const activeIsEditable = isEditableElement(document.activeElement) || isEditableElement(e.target);
      const overlayOpen = hasOpenOverlay();

      // Enter advances through form fields; dropdowns retain their own Enter behavior.
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        const active = document.activeElement;
        if (active instanceof HTMLInputElement && active.getAttribute('role') !== 'combobox' && moveToNextFormField(active)) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }

      // Ctrl/Cmd + O opens the current page's add form, even when a field has focus.
      if (isMod && key === 'o' && !e.shiftKey && !overlayOpen) {
        e.preventDefault();
        e.stopPropagation();
        if (newActionRef.current) {
          newActionRef.current();
          focusFirstFieldInNewForm();
        }
        return;
      }

      // Rule 6: Escape closes open modal/dropdown/popup first; if nothing is open, navigate back
      if (e.key === 'Escape') {
        if (helpOpen) {
          e.preventDefault();
          e.stopPropagation();
          setHelpOpen(false);
          return;
        }
        if (pendingTarget !== null) {
          e.preventDefault();
          e.stopPropagation();
          setPendingTarget(null);
          return;
        }
        if (overlayOpen) {
          // Let MUI's built-in Escape handler close the open Dialog/Menu/Popover
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        guardedNavigate(-1);
        return;
      }

      // Rule 7: Backspace navigates back only when NOT typing in an editable field and no overlay is open
      if (e.key === 'Backspace' && !isMod && !e.shiftKey) {
        if (activeIsEditable || overlayOpen) return;
        e.preventDefault();
        e.stopPropagation();
        guardedNavigate(-1);
        return;
      }

      // Help modal trigger: '?' (when not typing) or Ctrl/Cmd + /
      if ((e.key === '?' && !isMod && !activeIsEditable && !overlayOpen) || (isMod && key === '/')) {
        e.preventDefault();
        e.stopPropagation();
        setHelpOpen((prev) => !prev);
        return;
      }

      // Remaining shortcuts require Ctrl/Cmd
      if (!isMod) return;

      // Rule 3: Do not trigger navigation shortcuts when typing or when a modal/dialog is open
      if (activeIsEditable || overlayOpen) return;

      // Rule 4: Do not override normal copy if user has selected text on the page
      if (key === 'c' && !e.shiftKey) {
        const selectedText = window.getSelection()?.toString()?.trim();
        if (selectedText) return;
      }

      // Rule 5: Ctrl + Shift + B / D must take priority over Ctrl + B / D
      if (e.shiftKey && key === 'b') {
        e.preventDefault();
        e.stopPropagation();
        guardedNavigate('/invoices');
        return;
      }

      if (e.shiftKey && key === 'd') {
        e.preventDefault();
        e.stopPropagation();
        if (hasPermission('REPORTS_VIEW')) {
          guardedNavigate('/reports/daily-sales');
        }
        return;
      }

      if (e.shiftKey) return;




      const routeMap: Record<string, { path: string; permission?: string }> = {
        b: { path: '/production-invoices', permission: 'PRODUCTION_VIEW' },
        s: { path: '/workers', permission: 'EXPENSE_MANAGE' },
        e: { path: '/expenses', permission: 'EXPENSE_MANAGE' },
        d: { path: '/', permission: 'DASHBOARD_VIEW' },
        c: { path: '/customers', permission: 'CUSTOMER_MANAGE' },
        a: { path: '/alerts', permission: 'ALERTS_VIEW' },
      };

      const target = routeMap[key];
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();
      if (target.permission && !hasPermission(target.permission)) return;
      guardedNavigate(target.path);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [guardedNavigate, hasPermission, helpOpen, pendingTarget, user]);

  const value = useMemo<ShortcutContextValue>(
    () => ({
      openHelp: () => setHelpOpen(true),
      closeHelp: () => setHelpOpen(false),
      setDirtyForm,
      hasUnsavedChanges,
      guardedNavigate,
      registerNewAction,
    }),
    [guardedNavigate, hasUnsavedChanges, registerNewAction, setDirtyForm]
  );

  return (
    <ShortcutContext.Provider value={value}>
      {children}
      <KeyboardShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />

      {/* Unsaved Changes Confirmation Dialog */}
      <Dialog open={pendingTarget !== null} onClose={() => setPendingTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800 }}>
          <WarningAmber color="warning" />
          Unsaved Changes
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            You have unsaved changes on this page. Leaving now will discard your current edits.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setPendingTarget(null)}>
            Stay on Page
          </Button>
          <Button variant="contained" color="warning" onClick={confirmLeave}>
            Leave &amp; Discard
          </Button>
        </DialogActions>
      </Dialog>
    </ShortcutContext.Provider>
  );
};

export const useShortcuts = () => useContext(ShortcutContext);

export const useUnsavedChangesGuard = (formId: string, isDirty: boolean) => {
  const { setDirtyForm } = useShortcuts();
  useEffect(() => {
    setDirtyForm(formId, isDirty);
    return () => setDirtyForm(formId, false);
  }, [formId, isDirty, setDirtyForm]);
};

export const useNewActionShortcut = (handler?: () => void) => {
  const { registerNewAction } = useShortcuts();
  const latestRef = useRef(handler);
  latestRef.current = handler;

  useEffect(() => {
    if (!handler) {
      registerNewAction(null);
      return;
    }
    registerNewAction(() => latestRef.current?.());
    return () => registerNewAction(null);
  }, [Boolean(handler), registerNewAction]);
};
