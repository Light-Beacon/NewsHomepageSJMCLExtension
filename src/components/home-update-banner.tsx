import type { ExtensionFactoryApi } from "../types/sjmcl";
import type { Updater } from "../utils/updater";

export function createHomeUpdateBanner(api: ExtensionFactoryApi, updater: Updater) {
  const React = api.React;
  const { actions } = api.getHostContext();
  const { Alert, AlertIcon, AlertTitle, Box, Button, Flex, Text } = api.ChakraUI;

  return function HomeUpdateBanner() {
    const { state, preferences, preferencesError, installError } = updater.useUpdate();
    const [linkError, setLinkError] = React.useState(null as string | null);
    const hasUpdate = state.kind === "update" || (state.kind === "updating" && state.from === "update");
    if (!preferences.notifyOnHome || !hasUpdate) {
      return null;
    }

    const { version } = state;
    if (preferences.skippedVersions.includes(version.id)) return null;

    async function openRelease() {
      setLinkError(null);
      try {
        await actions.openExternalLink(version.releaseUrl);
      } catch {
        setLinkError("无法打开更新日志");
      }
    }

    return (
      <Alert status="info" borderRadius="md" mx="7px" mt="10px" width="auto" px={3} py={2}>
        <Box w="full">
          <Flex align="center" justify="space-between" wrap="wrap" gap={2}>
            <Flex align="center">
              <AlertIcon aria-hidden="true" />
              <AlertTitle fontSize="sm">发现了新的插件版本：V{version.id}</AlertTitle>
            </Flex>
            <Flex ms="auto" gap={1} wrap="wrap" justify="flex-end">
              <Button size="xs" variant="ghost" onClick={openRelease}>
                更新日志
              </Button>
              <Button size="xs" variant="ghost" onClick={() => updater.skipVersion(version.id)}>
                跳过
              </Button>
              <Button
                size="xs"
                colorScheme="blue"
                isDisabled={!updater.canInstall(version)}
                isLoading={state.kind === "updating"}
                onClick={updater.install}
              >
                更新
              </Button>
            </Flex>
          </Flex>
          {(preferencesError || linkError || installError) && (
            <Text role="alert" fontSize="sm" mt={1}>{preferencesError || linkError || installError}</Text>
          )}
        </Box>
      </Alert>
    );
  };
}
