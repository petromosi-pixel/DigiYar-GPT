'use strict';
const billingApi = require('../../_lib/billing-handlers');

module.exports = async function billingAdminReview(req, res) {
  return billingApi.adminReview(req, res);
};
