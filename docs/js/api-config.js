// API Configuration
const API_CONFIG = {
    // Base URL for API endpoints - change this for different environments
    BASE_URL: window.location.origin,  // Default to current origin, can be overridden for local development
    
    // API version prefix
    API_VERSION: '/api/v0',

    // API endpoints
    ENDPOINTS: {
        SETTINGS: {
            ADVANCED: '/settings/advanced',
            ADVANCED_SET: '/settings/advanced/set',
            DEFECTS: '/settings/defects',
            DEFECTS_SET: '/settings/defects/set',
            CLOTH_TYPES: '/settings/cloths',
            CLOTHS: '/settings/cloths'
        },
        MACHINE: {
            STATUS: '/machine/status',
            FULLIMAGE: '/machine/fullimage', 
            HEARTBEAT: '/machine/heartbeat'
        },
        DEFECTS: {
            SHEETS: '/sheets',
            SHEET_DEFECTS: '/sheets/defects',
            CHECK_PDF: '/sheets/checkpdf',
            PDF: '/sheets/pdf',
            LAST_DEFECTS: '/sheets/lastdefects'
        },
        DEBUG: {
            INFO: '/debug/info',
            GLOBAL_VARS: '/debug/globalvars',
            LOG: '/debug/log',
            TASK_LOG: '/debug/tasklog',
            PARAMENT: '/debug/parament',
            SCREENSHOT: '/debug/screenshot',
            PLC_REGS: '/debug/plcregs',
            SHARED_MEMORY: '/debug/sharedmemory',
            SHARED_MEMORY_SET: '/debug/sharedmemory/set'
        }
    }
};

// Helper function to get full API URL
function getApiUrl(endpoint) {
    return `${API_CONFIG.BASE_URL}${API_CONFIG.API_VERSION}${endpoint}`;
}

// Helper function to set base URL (useful for development)
function setApiBaseUrl(baseUrl) {
    API_CONFIG.BASE_URL = baseUrl;
}

// Export configuration
window.API_CONFIG = API_CONFIG;
window.getApiUrl = getApiUrl;
window.setApiBaseUrl = setApiBaseUrl; 