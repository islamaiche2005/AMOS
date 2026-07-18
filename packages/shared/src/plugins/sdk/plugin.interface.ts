import { PluginManifest } from './plugin-manifest.interface';
import { PluginLifecycle } from './plugin-lifecycle.interface';

export interface Plugin extends PluginLifecycle {
  manifest: PluginManifest;
}
