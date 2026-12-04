import type { ExtensionFactoryApi } from "../types/sjmcl";
import { checkVersionSupport } from "../utils/version-check";
import { footerFactory } from "../components/footer";
import { clearCache } from "../utils/news-homepage-api";
import { createUpdateCheckCard } from "../components/update-check-card";
import { getExtensionVersion } from "../utils/updater";
import type { Updater } from "../utils/updater";


export function createSettingsPage(api: ExtensionFactoryApi, updater: Updater) {
  const UpdateCheckCard = createUpdateCheckCard(api, updater);
  const React = api.React;
  const {
    Box,
    Button,
    VStack,
    Text,
    Grid,
    GridItem,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Card,
    Checkbox,
    Wrap,
    WrapItem,
  } = api.ChakraUI;
  const Footer = footerFactory(api);

  return function SettingsPage() {
    const { preferences, preferencesError } = updater.useUpdate();
    const hostData = api.useHostData();
    const host = api.getHostContext();
    const launcherVersion = hostData.config.basicInfo.launcherVersion;
    return (
      <Grid
        templateAreas={`  "main"
                          "footer"`}
        templateRows={"1fr auto"}
        h="100%"
        gap="4"
        m="20px"
      >
        <GridItem area={"main"}>
          <VStack spacing="4" align="stretch">
            {checkVersionSupport(launcherVersion).map((action, index) => (
              <Alert status={action.type} key={index} borderRadius="md">
                <AlertIcon />
                <Box>
                  <AlertTitle>
                    {action.type === "warning" ? "警告" : "提示"}
                  </AlertTitle>
                  <AlertDescription>
                    {action.description.replace("{version}", launcherVersion)}
                  </AlertDescription>
                </Box>
              </Alert>
            ))}
            <UpdateCheckCard/>
            <Card padding="20px 30px">
              <VStack spacing="4" align="stretch">
                <Text fontSize="lg" fontWeight="bold">
                  插件设置
                </Text>
                <Checkbox
                  isChecked={preferences.notifyOnHome}
                  onChange={(event: { target: { checked: boolean } }) =>
                    updater.savePreferences({ notifyOnHome: event.target.checked })
                  }
                >
                  在有版本更新时在主界面提示我
                </Checkbox>
                {preferencesError && <Text role="alert">{preferencesError}</Text>}
                <Wrap spacing='10px'>
                  <WrapItem>
                    <Button size= "sm"
                      variant= "outline"
                      title= "清除缓存"
                      onClick= { () => {
                        clearCache();
                      }}>清除缓存</Button>
                  </WrapItem>
                  <WrapItem>
                    <Button size= "sm"
                      variant= "outline"
                      title= "重新加载扩展"
                      onClick= { () => {
                        host.actions.reloadSelf();
                      }}>重新加载扩展</Button>
                  </WrapItem>
                </Wrap>
              </VStack>
            </Card>
          </VStack>
        </GridItem>
        <GridItem area={"footer"}>
          <Footer margin="0" license={null} info={`当前插件版本：${getExtensionVersion()}`} />
        </GridItem>
      </Grid>
    );
  };
}
