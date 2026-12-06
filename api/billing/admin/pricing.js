'use strict';
const billingApi = require('../../_lib/billing-handlers');

module.exports = async function billingAdminPricing(req, res) {
  return billingApi.adminPricing(req, res);
};
