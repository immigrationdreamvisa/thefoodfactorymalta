import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Building2,
  Calendar,
  Mail,
  Phone,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  FileCheck,
  Clock,
  Loader2,
} from 'lucide-react';

export interface OfferCompany {
  _id?: string;
  name: string;
  email?: string;
  phone?: string;
  website?: string;
}

export interface OfferFile {
  url: string;
  originalName?: string;
  size?: number;
  format?: string;
}

export interface OfferData {
  _id: string;
  reference: string;
  status: 'Approved' | 'Sent' | 'Draft' | 'Pending' | string;
  company: OfferCompany;
  file: OfferFile;
  notes?: string;
  createdAt: string;
}

export interface OfferApiResponse {
  success: boolean;
  message?: string;
  data?: OfferData;
  errors?: unknown[];
}

export interface OfferVerificationProps {
  /**
   * Fixed default company ID used for the query
   * Defaults to '6b07dee11eea00daa8257a35' per spec
   */
  companyId?: string;
  /**
   * Base API URL endpoint
   */
  apiUrl?: string;
  /**
   * Optional initial reference code to populate and automatically verify
   */
  initialReference?: string;
  /**
   * Optional custom styling class names
   */
  className?: string;
  /**
   * Callback fired when an offer is successfully retrieved
   */
  onVerified?: (offer: OfferData) => void;
  /**
   * Optional callback for navigation if integrated into an app
   */
  onBack?: () => void;
}

export const OfferVerification: React.FC<OfferVerificationProps> = ({
  companyId = '6b07dee11eea00daa8257a35',
  apiUrl = 'https://offer-letter-app.onrender.com/api/v1/public/offers',
  initialReference = '',
  className = '',
  onVerified,
}) => {
  const [referenceInput, setReferenceInput] = useState<string>(initialReference.toUpperCase().trim());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [offerData, setOfferData] = useState<OfferData | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [imageLoadFailed, setImageLoadFailed] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = initialReference.trim().toUpperCase();
    if (trimmed) {
      setReferenceInput(trimmed);
      executeSearch(trimmed);
    }
    return () => {
      abortControllerRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReference]);

  // Normalize input: uppercase and trimmed
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const cleaned = rawVal.toUpperCase().replace(/\s+/g, '');
    setReferenceInput(cleaned);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const executeSearch = async (refToSearch: string) => {
    const cleanRef = refToSearch.trim().toUpperCase();
    if (!cleanRef) {
      setErrorMessage('Please enter an Offer Letter Reference Number to verify.');
      inputRef.current?.focus();
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    setImageLoadFailed(false);

    const normalizedBase = apiUrl.replace(/\/+$/, '');
    const endpointUrl = normalizedBase.endsWith('/api/v1/public/offers')
      ? normalizedBase
      : `${normalizedBase}/api/v1/public/offers`;
    const targetUrl = `${endpointUrl}?companyId=${encodeURIComponent(companyId)}&reference=${encodeURIComponent(cleanRef)}`;

    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      const jsonResult: OfferApiResponse = await response.json().catch(() => ({
        success: false,
        message: `HTTP ${response.status}: Unable to parse server response.`,
      }));

      if (response.ok && jsonResult.success && jsonResult.data) {
        setOfferData(jsonResult.data);
        onVerified?.(jsonResult.data);
      } else {
        const errorMsg =
          jsonResult.message ||
          (response.status === 404
            ? `Offer reference "${cleanRef}" not found in the official registry.`
            : 'Verification request failed. Please check the reference number and try again.');
        setErrorMessage(errorMsg);
        setOfferData(null);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        'Unable to connect to the verification server. Please check your connection and try again.'
      );
      setOfferData(null);
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(referenceInput);
  };

  const handleCopyReference = () => {
    if (!offerData?.reference) return;
    navigator.clipboard.writeText(offerData.reference);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setReferenceInput('');
    setOfferData(null);
    setErrorMessage(null);
    setImageLoadFailed(false);
    inputRef.current?.focus();
  };

  // Helper file format checks
  const isPdfFile = (file?: OfferFile): boolean => {
    if (!file?.url) return false;
    const format = (file.format || '').toLowerCase();
    const url = file.url.toLowerCase();
    const orig = (file.originalName || '').toLowerCase();
    return format === 'pdf' || url.endsWith('.pdf') || url.includes('.pdf?') || orig.endsWith('.pdf');
  };

  const isImageFile = (file?: OfferFile): boolean => {
    if (!file?.url) return false;
    const format = (file.format || '').toLowerCase();
    const url = file.url.toLowerCase();
    const orig = (file.originalName || '').toLowerCase();
    const imageExtensions = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'];
    return (
      imageExtensions.includes(format) ||
      imageExtensions.some(ext => url.endsWith(`.${ext}`) || url.includes(`.${ext}?`) || orig.endsWith(`.${ext}`))
    );
  };

  const formatDate = (isoString?: string): string => {
    if (!isoString) return 'Official Issue';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const getStatusBadge = (status?: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Approved & Verified
        </span>
      );
    }
    if (s === 'sent') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
          <Clock className="w-3.5 h-3.5" />
          Dispatched / Sent
        </span>
      );
    }
    if (s === 'draft') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
          <AlertCircle className="w-3.5 h-3.5" />
          Draft Status
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wide bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/20">
        <FileCheck className="w-3.5 h-3.5" />
        {status || 'Recorded'}
      </span>
    );
  };

  return (
    <div className={`w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 font-sans ${className}`}>
      {/* Top Header & Executive Title */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 text-slate-100 text-xs font-semibold tracking-wider uppercase mb-3 shadow-sm border border-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Official Document Verification Portal</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight mb-2">
          Offer Letter & Credentials Verification
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
          Authenticate public offer letters, verify issuing authority authenticity, and inspect official digital documents directly from the secure cloud repository.
        </p>
      </div>

      {/* Verification Search Bar Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 mb-8 transition-all">
        <form onSubmit={handleFormSubmit} className="relative">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                <Search className="w-5 h-5" />
              </div>
              <input
                ref={inputRef}
                type="text"
                value={referenceInput}
                onChange={handleInputChange}
                placeholder="Enter Reference (e.g., OFF-2026-CZY9LD)"
                className="w-full pl-11 pr-24 sm:pr-28 py-3.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 text-sm sm:text-base font-mono uppercase font-semibold rounded-xl border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition"
                disabled={isLoading}
                aria-label="Offer Letter Reference Number"
              />
              {referenceInput && (
                <button
                  type="button"
                  onClick={() => setReferenceInput('')}
                  className="absolute right-3 inset-y-0 my-auto h-7 px-2 text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded transition"
                  title="Clear reference"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || !referenceInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-indigo-600 dark:hover:bg-indigo-500 font-semibold text-sm sm:text-base rounded-xl shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition transform active:scale-[0.99] cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <span>Verify Reference</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-800 shadow-md space-y-6"
        >
          <div className="flex items-center justify-center gap-3 py-2 text-indigo-600 dark:text-indigo-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-sm font-semibold tracking-wide">
              Looking up official offer record...
            </span>
          </div>
          <div className="animate-pulse space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-2">
                <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded"></div>
                <div className="h-4 w-32 bg-slate-100 dark:bg-slate-800 rounded"></div>
              </div>
              <div className="h-8 w-28 bg-slate-200 dark:bg-slate-800 rounded-full"></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl"></div>
              <div className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl"></div>
              <div className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl"></div>
            </div>
            <div className="h-96 bg-slate-100 dark:bg-slate-800 rounded-xl"></div>
          </div>
        </div>
      )}

      {/* Error & Warning Alert Banner */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-6 mb-8 text-rose-900 dark:text-rose-200 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-base mb-1">Verification Alert</h3>
              <p className="text-sm opacity-90 leading-relaxed mb-3">{errorMessage}</p>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => executeSearch(referenceInput)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                >
                  Clear Search
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Initial Empty / Guidance State (when no search made yet) */}
      {!isLoading && !errorMessage && !offerData && (
        <div className="bg-slate-50 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 sm:p-12 text-center text-slate-600 dark:text-slate-400">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4 border border-indigo-100 dark:border-indigo-900">
            <FileCheck className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200 mb-2">
            Awaiting Offer Reference Number
          </h2>
          <p className="max-w-md mx-auto text-sm leading-relaxed mb-6">
            Enter the unique reference printed on your official offer letter (for example, <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">OFF-2026-CZY9LD</span>) to verify its status and inspect authenticated documents.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto text-left">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-xs">
              <div className="text-indigo-600 dark:text-indigo-400 font-bold text-sm mb-1">01. Locate Code</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Find the reference ID on page 1 of your offer document.</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-xs">
              <div className="text-indigo-600 dark:text-indigo-400 font-bold text-sm mb-1">02. Live Check</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Our system matches the cryptographic record against the cloud ledger.</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 shadow-xs">
              <div className="text-indigo-600 dark:text-indigo-400 font-bold text-sm mb-1">03. Review Record</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">View official issuing entity details and embedded PDF or image preview.</p>
            </div>
          </div>
        </div>
      )}

      {/* Verified Offer Letter Result Card (Upon Success) */}
      {!isLoading && offerData && (
        <div className="space-y-6">
          {/* Card 1: Clean Verification Header & Issuing Entity */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600" />

            <div className="p-6 sm:p-8 space-y-6">
              {/* Header: Verified Badge, Status Pill, Issue Date, Reference */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    VERIFIED RECORD
                  </span>
                  {getStatusBadge(offerData.status)}
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Issued: {formatDate(offerData.createdAt)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <h2 className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-slate-900 dark:text-white">
                    {offerData.reference}
                  </h2>
                  <button
                    type="button"
                    onClick={handleCopyReference}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Copy reference number"
                  >
                    {copied ? (
                      <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-5 h-5" />
                    )}
                  </button>
                  {copied && (
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Copied!
                    </span>
                  )}
                </div>
              </div>

              {/* Clean Issuing Entity Panel */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 sm:p-5 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                  <span>Issuing Entity</span>
                </div>
                <div className="font-bold text-slate-900 dark:text-slate-100 text-base sm:text-lg tracking-tight uppercase">
                  {offerData.company?.name || 'Issuing Authority'}
                </div>
                {(offerData.company?.email || offerData.company?.phone) && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-slate-600 dark:text-slate-400">
                    {offerData.company?.email && (
                      <a
                        href={`mailto:${offerData.company.email}`}
                        className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{offerData.company.email}</span>
                      </a>
                    )}
                    {offerData.company?.phone && (
                      <a
                        href={`tel:${offerData.company.phone}`}
                        className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                      >
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{offerData.company.phone}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Clean Embedded Document Preview (No Download Links, No Filename) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 p-4 sm:p-6">
            <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden min-h-[600px] flex flex-col">
              {offerData.file?.url ? (
                isPdfFile(offerData.file) ? (
                  <iframe
                    src={offerData.file.url}
                    className="w-full h-[650px] rounded-xl border-0 bg-white"
                    title="Offer Letter PDF Preview"
                  />
                ) : isImageFile(offerData.file) && !imageLoadFailed ? (
                  <div className="w-full flex-1 flex items-center justify-center p-4 overflow-auto">
                    <img
                      src={offerData.file.url}
                      alt="Offer Document"
                      onError={() => setImageLoadFailed(true)}
                      className="max-h-[650px] object-contain mx-auto rounded-xl shadow"
                    />
                  </div>
                ) : (
                  <div className="w-full flex-1 flex items-center justify-center p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Document preview is unavailable in this browser.
                  </div>
                )
              ) : (
                <div className="w-full flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
                  No document attached to this record.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OfferVerification;
