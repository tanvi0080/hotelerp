import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const uppercaseTextInput = (event: Event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  if (target instanceof HTMLInputElement && !['text', 'search', 'tel', 'url'].includes(target.type)) return;

  const start = target.selectionStart;
  const end = target.selectionEnd;
  const uppercaseValue = target.value.toLocaleUpperCase();
  if (target.value === uppercaseValue) return;

  const prototype = target instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  valueSetter?.call(target, uppercaseValue);
  if (start !== null && end !== null) target.setSelectionRange(start, end);
};
document.addEventListener('input', uppercaseTextInput, true);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
