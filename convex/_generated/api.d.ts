/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as about from "../about.js";
import type * as actionPlan from "../actionPlan.js";
import type * as admins from "../admins.js";
import type * as approvedMovies from "../approvedMovies.js";
import type * as associations from "../associations.js";
import type * as audit from "../audit.js";
import type * as auth from "../auth.js";
import type * as classificationFees from "../classificationFees.js";
import type * as classificationGuide from "../classificationGuide.js";
import type * as cloudinary from "../cloudinary.js";
import type * as contact from "../contact.js";
import type * as dashboard from "../dashboard.js";
import type * as departments from "../departments.js";
import type * as enforcement from "../enforcement.js";
import type * as events from "../events.js";
import type * as executiveDirector from "../executiveDirector.js";
import type * as faq from "../faq.js";
import type * as forms from "../forms.js";
import type * as http from "../http.js";
import type * as leadership from "../leadership.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_charterIcons from "../lib/charterIcons.js";
import type * as lib_contactRoles from "../lib/contactRoles.js";
import type * as lib_departmentIcons from "../lib/departmentIcons.js";
import type * as lib_fields from "../lib/fields.js";
import type * as lib_media from "../lib/media.js";
import type * as lib_paymentIcons from "../lib/paymentIcons.js";
import type * as lib_ratings from "../lib/ratings.js";
import type * as lib_single from "../lib/single.js";
import type * as lib_site from "../lib/site.js";
import type * as licensing from "../licensing.js";
import type * as managementStaff from "../managementStaff.js";
import type * as media from "../media.js";
import type * as news from "../news.js";
import type * as nfvcbPicks from "../nfvcbPicks.js";
import type * as paymentGuide from "../paymentGuide.js";
import type * as policy from "../policy.js";
import type * as seedPhaseB from "../seedPhaseB.js";
import type * as seedPhaseC from "../seedPhaseC.js";
import type * as seedPhaseD from "../seedPhaseD.js";
import type * as seedPhaseE from "../seedPhaseE.js";
import type * as serviceCharter from "../serviceCharter.js";
import type * as site from "../site.js";
import type * as zones from "../zones.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  about: typeof about;
  actionPlan: typeof actionPlan;
  admins: typeof admins;
  approvedMovies: typeof approvedMovies;
  associations: typeof associations;
  audit: typeof audit;
  auth: typeof auth;
  classificationFees: typeof classificationFees;
  classificationGuide: typeof classificationGuide;
  cloudinary: typeof cloudinary;
  contact: typeof contact;
  dashboard: typeof dashboard;
  departments: typeof departments;
  enforcement: typeof enforcement;
  events: typeof events;
  executiveDirector: typeof executiveDirector;
  faq: typeof faq;
  forms: typeof forms;
  http: typeof http;
  leadership: typeof leadership;
  "lib/access": typeof lib_access;
  "lib/audit": typeof lib_audit;
  "lib/charterIcons": typeof lib_charterIcons;
  "lib/contactRoles": typeof lib_contactRoles;
  "lib/departmentIcons": typeof lib_departmentIcons;
  "lib/fields": typeof lib_fields;
  "lib/media": typeof lib_media;
  "lib/paymentIcons": typeof lib_paymentIcons;
  "lib/ratings": typeof lib_ratings;
  "lib/single": typeof lib_single;
  "lib/site": typeof lib_site;
  licensing: typeof licensing;
  managementStaff: typeof managementStaff;
  media: typeof media;
  news: typeof news;
  nfvcbPicks: typeof nfvcbPicks;
  paymentGuide: typeof paymentGuide;
  policy: typeof policy;
  seedPhaseB: typeof seedPhaseB;
  seedPhaseC: typeof seedPhaseC;
  seedPhaseD: typeof seedPhaseD;
  seedPhaseE: typeof seedPhaseE;
  serviceCharter: typeof serviceCharter;
  site: typeof site;
  zones: typeof zones;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
