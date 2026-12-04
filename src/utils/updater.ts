import type { ExtensionFactoryApi } from "../types/sjmcl";

declare const __EXT_VERSION__: string;

const UPDATE_API_URL = "https://sjmclapi.bugjump.net/releases/latest";
const RELEASE_TAG_URL = "https://github.com/Light-Beacon/NewsHomepageSJMCLExtension/releases/tag/";
const CURRENT_VERSION = __EXT_VERSION__;

export function getExtensionVersion(){
    return CURRENT_VERSION;
}

export interface VersionInfo {
    id: string,
    publishTime: string,
    updateLog: string,
    downloadUrl: string | null,
    releaseUrl: string,
}

export type UpdateState =
	| { kind: "checking" }
	| { kind: "error"; message: string }
	| { kind: "latest"; version: VersionInfo }
	| { kind: "update"; version: VersionInfo }
    | { kind: "developing"; version: VersionInfo }
    | { kind: "updating"; version: VersionInfo; from: "update" | "developing" };


function normalizeVersion(value: unknown): string {
    if (typeof value !== "string") {
        throw Error("无法解析版本名称")
    }

    const trimmed = value.trim().replace(/^v/i, "");
    return trimmed;
}

function resolveVersion(payload: unknown): VersionInfo {
    if (!payload || typeof payload !== "object") {
        throw Error("无法解析版本")
    }
    const record = payload as Record<string, unknown>;
    const id = normalizeVersion(record.tag_name);
    if (!id) throw Error("无法解析版本名称");
    const asset = Array.isArray(record.assets) && record.assets.find(
        (entry) => typeof entry?.name === "string" && entry.name.endsWith(".sjmclx") &&
            typeof entry.browser_download_url === "string" && entry.browser_download_url
    );
    return {
        id,
        publishTime: String(record.published_at),
        downloadUrl: asset ? asset.browser_download_url : null,
        updateLog: String(record.body),
        releaseUrl: RELEASE_TAG_URL + encodeURIComponent(String(record.tag_name).trim()),
    }
}

function isNewerVersion(remoteVersion: string, currentVersion: string): boolean {
    const normalize = (value: string): number[] =>
        value
            .replace(/^v/i, "")
            .split(/[.-]/)
            .map((part) => {
                const numeric = Number(part);
                return Number.isFinite(numeric) ? numeric : 0;
            });

    const remoteParts = normalize(remoteVersion);
    const currentParts = normalize(currentVersion);
    const length = Math.max(remoteParts.length, currentParts.length);

    for (let i = 0; i < length; i += 1) {
        const remote = remoteParts[i] ?? 0;
        const current = currentParts[i] ?? 0;

        if (remote > current) {
            return true;
        }

        if (remote < current) {
            return false;
        }
    }

    return false;
}

interface UpdatePreferences {
    notifyOnHome: boolean;
    skippedVersions: string[];
}

function readPreferences(key: string): UpdatePreferences {
    try {
        const saved = JSON.parse(window.localStorage.getItem(key) ?? "null");
        return {
            notifyOnHome: saved?.notifyOnHome !== false,
            skippedVersions: Array.isArray(saved?.skippedVersions)
                ? saved.skippedVersions.filter((id: unknown) => typeof id === "string")
                : [],
        };
    } catch {
        return { notifyOnHome: true, skippedVersions: [] };
    }
}

interface UpdateSnapshot {
    state: UpdateState;
    preferences: UpdatePreferences;
    preferencesError: string | null;
    installError: string | null;
}

export function createUpdater(api: ExtensionFactoryApi) {
    const { actions } = api.getHostContext();
    const preferencesKey = api.identifier + ":update-preferences";
    const listeners = new Set<() => void>();
    let snapshot: UpdateSnapshot = {
        state: { kind: "checking" },
        preferences: readPreferences(preferencesKey),
        preferencesError: null,
        installError: null,
    };

    function publish(changes: Partial<UpdateSnapshot>) {
        snapshot = { ...snapshot, ...changes };
        listeners.forEach((listener) => listener());
    }

    function subscribe(listener: () => void) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    }

    function getSnapshot() {
        return snapshot;
    }

    function useUpdate() {
        return api.React.useSyncExternalStore(subscribe, getSnapshot) as UpdateSnapshot;
    }

    function savePreferences(changes: Partial<UpdatePreferences>) {
        const preferences = { ...snapshot.preferences, ...changes };
        try {
            window.localStorage.setItem(preferencesKey, JSON.stringify(preferences));
            publish({ preferences, preferencesError: null });
        } catch {
            publish({ preferencesError: "无法保存更新提示设置" });
        }
    }

    async function check() {
        publish({ state: { kind: "checking" }, installError: null });
        try {
            const response = await actions.requestText(UPDATE_API_URL);
            const version = resolveVersion(JSON.parse(response));
            const kind = isNewerVersion(version.id, CURRENT_VERSION) ? "update"
                : isNewerVersion(CURRENT_VERSION, version.id) ? "developing" : "latest";
            publish({ state: { kind, version } });
        } catch (error) {
            publish({ state: { kind: "error", message: error instanceof Error ? error.message : String(error) } });
        }
    }

    function canInstall(version: VersionInfo) {
        return Boolean(actions.updateSelf && version.downloadUrl);
    }

    async function install() {
        const { state } = snapshot;
        if (state.kind !== "update" && state.kind !== "developing") return;
        const { version } = state;
        if (!actions.updateSelf || !version.downloadUrl) return;

        publish({ state: { kind: "updating", version, from: state.kind }, installError: null });
        try {
            await actions.updateSelf(version.downloadUrl, version.id);
            publish({ state });
        } catch (error) {
            publish({ state, installError: "更新失败：" + (error instanceof Error ? error.message : String(error)) });
        }
    }

    void check();

    return {
        useUpdate,
        check,
        canInstall,
        install,
        savePreferences,
        skipVersion(id: string) {
            const { skippedVersions } = snapshot.preferences;
            if (!skippedVersions.includes(id)) {
                savePreferences({ skippedVersions: [...skippedVersions, id] });
            }
        },
    };
}

export type Updater = ReturnType<typeof createUpdater>;
