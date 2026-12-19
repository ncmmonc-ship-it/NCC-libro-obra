import type {WorkTypeCode} from '../types/domain';

interface WorkTypeIconProps {
  code: WorkTypeCode;
  className?: string;
}

export function WorkTypeIcon({code, className = 'h-4 w-4 shrink-0'}: WorkTypeIconProps) {
  if (code === 'AG') {
    // Neighborhood house connected to blue potable water main
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M4 10.5L12 4l8 6.5" />
        <path d="M6.5 9.2V16h11V9.2" fill="#EFF6FF" />
        <path d="M2.5 19.5h19" strokeWidth="2.2" />
        <path d="M12 16v3.5" />
        <path
          d="M12 9.2c0 0-2.1 2.4-2.1 3.7a2.1 2.1 0 0 0 4.2 0c0-1.3-2.1-3.7-2.1-3.7Z"
          fill="#60A5FA"
          stroke="#1D4ED8"
          strokeWidth="1.3"
        />
      </svg>
    );
  }

  if (code === 'CL') {
    // Neighborhood house connected to red sanitary sewer collector + manhole
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#DC2626"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M4 10.5L12 4l8 6.5" />
        <path d="M6.5 9.2V15h11V9.2" fill="#FEF2F2" />
        <path d="M2.5 19.5h7M14.5 19.5h7" strokeWidth="2.2" />
        <circle cx="12" cy="19.5" r="2.6" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.9" />
        <path d="M12 15v1.9" />
        <path d="M9.6 12.2h4.8" strokeWidth="1.5" />
      </svg>
    );
  }

  if (code === 'AG-CL') {
    // Neighborhood house served by both blue water main and red sewer collector with manhole
    return (
      <svg
        viewBox="0 0 28 24"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className === 'h-4 w-4 shrink-0' ? 'h-4 w-5 shrink-0' : className}
        aria-hidden="true"
      >
        <path d="M6 10.2L14 4l8 6.2" stroke="#0F3D4C" />
        <path d="M8.5 8.8V14.5h11V8.8" stroke="#0F3D4C" fill="#F8FAFC" />
        {/* Blue water service (left) */}
        <path d="M2.5 18.2h8.5" stroke="#1D4ED8" strokeWidth="2.1" />
        <path d="M10.5 14.5v3.7" stroke="#1D4ED8" />
        <path
          d="M6.5 12.2c0 0-1.6 1.8-1.6 2.8a1.6 1.6 0 0 0 3.2 0c0-1-1.6-2.8-1.6-2.8Z"
          fill="#60A5FA"
          stroke="#1D4ED8"
          strokeWidth="1.1"
        />
        {/* Red sewer collector + manhole (right) */}
        <path d="M14.5 18.2h4.5M23.5 18.2h2" stroke="#DC2626" strokeWidth="2.1" />
        <path d="M17.5 14.5v3.7" stroke="#DC2626" />
        <circle cx="21.2" cy="18.2" r="2.3" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.7" />
      </svg>
    );
  }

  // OC: Clean modern architectural facade (cement green)
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="#3F6B5B"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 10.5L12.5 5l8.5 3.8" />
      <path d="M4.5 9.8V20h15V8.3" fill="#EDF4F1" />
      <path d="M2.5 20h19" strokeWidth="2" />
      <rect x="7.5" y="12.5" width="3.2" height="3.2" fill="#DCEAE4" strokeWidth="1.4" />
      <rect x="13.5" y="12.5" width="3.2" height="3.2" fill="#DCEAE4" strokeWidth="1.4" />
      <path d="M10.5 20v-3.2h3V20" strokeWidth="1.5" />
    </svg>
  );
}
